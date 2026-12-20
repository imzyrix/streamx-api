export const STREAMX_UA = "StreamX-API/2.0 (+https://api.streamx.qzz.io)";

const inflight = new Map();
const memoryCache = new Map();
const MAX_MEMORY_ITEMS = 500;

const circuitBreakers = new Map();
const providerTelemetry = new Map();
const rateLimitWindows = new Map();

function cacheStore() {
  try {
    return typeof caches !== "undefined" && caches.default ? caches.default : null;
  } catch {
    return null;
  }
}

function cacheRequestForKey(key) {
  const raw = String(key || "");
  const absolute = /^https?:\/\//i.test(raw)
    ? raw
    : `https://streamx.internal/v2/cache/${encodeURIComponent(raw)}`;
  try {
    return new Request(absolute, { method: "GET" });
  } catch {
    return null;
  }
}

function setMemoryCache(key, value, ttlSec, staleTtlSec) {
  if (memoryCache.size >= MAX_MEMORY_ITEMS) {
    const firstKey = memoryCache.keys().next().value;
    if (firstKey !== undefined) memoryCache.delete(firstKey);
  }
  const now = Date.now();
  memoryCache.set(key, {
    value,
    freshUntil: now + ttlSec * 1000,
    staleUntil: now + staleTtlSec * 1000,
    storedAt: new Date(now).toISOString(),
  });
}

export async function singleFlight(key, fn) {
  if (inflight.has(key)) return inflight.get(key);
  const promise = Promise.resolve()
    .then(fn)
    .finally(() => {
      inflight.delete(key);
    });
  inflight.set(key, promise);
  return promise;
}

export function getCircuitState(providerId) {
  const state = circuitBreakers.get(providerId) || {
    failures: 0,
    status: "closed",
    openedAt: 0,
    lastFailure: null,
    lastSuccess: null,
  };
  if (state.status === "open" && Date.now() - state.openedAt >= 60_000) {
    state.status = "half-open";
    circuitBreakers.set(providerId, state);
  }
  return state;
}

export function recordProviderSuccess(providerId, latencyMs = 0) {
  const state = getCircuitState(providerId);
  state.failures = 0;
  state.status = "closed";
  state.lastSuccess = new Date().toISOString();
  circuitBreakers.set(providerId, state);

  const stats = providerTelemetry.get(providerId) || {
    calls: 0,
    successes: 0,
    failures: 0,
    lastLatencyMs: null,
    lastSuccess: null,
    lastError: null,
  };
  stats.calls += 1;
  stats.successes += 1;
  stats.lastLatencyMs = latencyMs;
  stats.lastSuccess = state.lastSuccess;
  providerTelemetry.set(providerId, stats);
}

export function recordProviderFailure(providerId, error) {
  const state = getCircuitState(providerId);
  state.failures += 1;
  state.lastFailure = new Date().toISOString();
  if (state.failures >= 3) {
    state.status = "open";
    state.openedAt = Date.now();
  }
  circuitBreakers.set(providerId, state);

  const stats = providerTelemetry.get(providerId) || {
    calls: 0,
    successes: 0,
    failures: 0,
    lastLatencyMs: null,
    lastSuccess: null,
    lastError: null,
  };
  stats.calls += 1;
  stats.failures += 1;
  stats.lastError = error instanceof Error ? error.message : String(error || "unknown error");
  providerTelemetry.set(providerId, stats);
}

export function getProviderTelemetry(providerId) {
  const circuit = getCircuitState(providerId);
  const stats = providerTelemetry.get(providerId) || {
    calls: 0,
    successes: 0,
    failures: 0,
    lastLatencyMs: null,
    lastSuccess: null,
    lastError: null,
  };
  return {
    circuit: circuit.status,
    failuresInWindow: circuit.failures,
    ...stats,
  };
}

export function resetResilienceState() {
  inflight.clear();
  memoryCache.clear();
  circuitBreakers.clear();
  providerTelemetry.clear();
  rateLimitWindows.clear();
}

export function checkClientRateLimit(request, limit = 120, windowMs = 60_000) {
  const ip =
    request.headers.get("cf-connecting-ip") ||
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "local";
  const now = Date.now();
  const entry = rateLimitWindows.get(ip);
  if (!entry || now - entry.start >= windowMs) {
    if (rateLimitWindows.size > 2000) rateLimitWindows.clear();
    rateLimitWindows.set(ip, { start: now, count: 1 });
    return { allowed: true, remaining: limit - 1, resetInMs: windowMs };
  }
  entry.count += 1;
  const remaining = Math.max(0, limit - entry.count);
  return {
    allowed: entry.count <= limit,
    remaining,
    resetInMs: Math.max(0, windowMs - (now - entry.start)),
  };
}

export async function cachedProviderCall(context, options, producer) {
  const {
    providerId,
    cacheKey,
    ttlSec = 3600,
    staleTtlSec = ttlSec * 6,
    allowStale = true,
  } = options;

  const mem = memoryCache.get(cacheKey);
  const now = Date.now();
  if (mem && now < mem.freshUntil) {
    return { data: mem.value, cache: "HIT", stale: false };
  }

  const cfCache = cacheStore();
  const cfReq = cfCache ? cacheRequestForKey(cacheKey) : null;
  if (cfCache && cfReq) {
    try {
      const hit = await cfCache.match(cfReq);
      if (hit) {
        const parsed = await hit.json();
        setMemoryCache(cacheKey, parsed, ttlSec, staleTtlSec);
        return { data: parsed, cache: "HIT", stale: false };
      }
    } catch {
      /* ignore cache read errors */
    }
  }

  const circuit = getCircuitState(providerId);
  if (circuit.status === "open") {
    if (allowStale && mem && now < mem.staleUntil) {
      return { data: mem.value, cache: "STALE", stale: true };
    }
    return { data: null, cache: "CIRCUIT_OPEN", stale: false };
  }

  const startedAt = Date.now();
  try {
    const result = await singleFlight(cacheKey, producer);
    if (result != null) {
      recordProviderSuccess(providerId, Date.now() - startedAt);
      setMemoryCache(cacheKey, result, ttlSec, staleTtlSec);
      if (cfCache && cfReq && context && typeof context.waitUntil === "function") {
        context.waitUntil(
          cfCache.put(
            cfReq,
            new Response(JSON.stringify(result), {
              headers: {
                "content-type": "application/json; charset=utf-8",
                "cache-control": `public, max-age=${ttlSec}, stale-while-revalidate=${staleTtlSec}`,
              },
            }),
          ),
        );
      }
      return { data: result, cache: "MISS", stale: false };
    }
    return { data: null, cache: "EMPTY", stale: false };
  } catch (err) {
    recordProviderFailure(providerId, err);
    if (allowStale && mem && now < mem.staleUntil) {
      return { data: mem.value, cache: "STALE", stale: true };
    }
    return { data: null, cache: "ERROR", stale: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export async function fetchWithRetry(url, options = {}) {
  const {
    method = "GET",
    headers = {},
    body,
    timeoutMs = 8000,
    retries = 1,
    accept = "application/json",
  } = options;

  let lastError = null;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(url, {
        method,
        headers: {
          "user-agent": STREAMX_UA,
          accept,
          ...headers,
        },
        body,
        signal: controller.signal,
        redirect: "follow",
      });
      clearTimeout(timer);

      if (response.status === 429 || response.status >= 500) {
        lastError = new Error(`HTTP ${response.status}`);
        if (attempt < retries) {
          await new Promise((r) => setTimeout(r, 250 * (attempt + 1)));
          continue;
        }
        throw lastError;
      }
      if (!response.ok) {
        if (response.status === 404) return null;
        throw new Error(`HTTP ${response.status}`);
      }
      return response;
    } catch (err) {
      clearTimeout(timer);
      lastError = err;
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 200 * (attempt + 1)));
        continue;
      }
      throw lastError;
    }
  }
  throw lastError;
}

export async function fetchJsonSafe(url, options = {}) {
  const response = await fetchWithRetry(url, { ...options, accept: "application/json" });
  if (!response) return null;
  return response.json();
}

export async function fetchTextSafe(url, options = {}) {
  const response = await fetchWithRetry(url, { ...options, accept: "text/xml, application/xml, text/plain, */*" });
  if (!response) return null;
  return response.text();
}
