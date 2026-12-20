import { cachedProviderCall, fetchJsonSafe } from "../resilience.js";
import { createRecord } from "../schema.js";

const ESPN_BASE = "https://site.api.espn.com/apis/site/v2/sports";

const SPORT_PATHS = {
  basketball: "basketball/nba/scoreboard",
  cricket: "cricket/scoreboard",
  tennis: "tennis/scoreboard",
};

export const espnAdapter = {
  id: "espn-public",
  name: "ESPN Public Scoreboard",
  website: "https://www.espn.com",
  auth: "none",
  rateLimit: "Undocumented public site JSON; cached 15 minutes",
  license: "Public ESPN scoreboard JSON",
  limitations: "Undocumented frontend JSON endpoint; covers live/recent scoreboards for NBA basketball, cricket, and tennis.",
  supportedTypes: ["sports"],
  supportedCategories: ["sports", "live-entertainment"],
  operations: ["trending", "discover"],
  timeoutMs: 8000,
  cacheTtl: 900,

  async scoreboard(context, { sport = "basketball", limit = 15 }) {
    const path = SPORT_PATHS[sport];
    if (!path) return { items: [], cache: "SKIP", stale: false };
    const url = `${ESPN_BASE}/${path}`;
    const res = await cachedProviderCall(
      context,
      { providerId: "espn-public", cacheKey: url, ttlSec: 900 },
      () => fetchJsonSafe(url, { timeoutMs: 8000 }),
    );
    const events = Array.isArray(res.data?.events) ? res.data.events.slice(0, limit) : [];
    return {
      items: events.map((ev) => shapeEspnEvent(ev, sport)),
      cache: res.cache,
      stale: res.stale,
    };
  },

  async healthCheck() {
    const started = Date.now();
    const data = await fetchJsonSafe(`${ESPN_BASE}/basketball/nba/scoreboard`, { timeoutMs: 5000, retries: 0 });
    return { ok: Array.isArray(data?.events), latencyMs: Date.now() - started };
  },
};

function shapeEspnEvent(ev, sport) {
  const comp = Array.isArray(ev.competitions) ? ev.competitions[0] : null;
  const competitors = Array.isArray(comp?.competitors)
    ? comp.competitors.map((c) => ({
        name: c.team?.displayName || c.athlete?.displayName || null,
        score: c.score ?? null,
        homeAway: c.homeAway || null,
      }))
    : [];
  const broadcast = Array.isArray(comp?.broadcasts)
    ? comp.broadcasts.flatMap((b) => b.names || []).filter(Boolean)
    : [];

  return createRecord({
    id: `espn:${sport}:${ev.id}`,
    title: ev.name || ev.shortName || null,
    type: "sports",
    category: "sports",
    format: sport,
    genres: [sport.charAt(0).toUpperCase() + sport.slice(1)],
    tags: [sport, "scoreboard"],
    releaseDate: ev.date || null,
    releaseYear: ev.date ? Number(String(ev.date).slice(0, 4)) : null,
    status: ev.status?.type?.description || null,
    externalIds: { espn: String(ev.id) },
    officialWebsite: ev.links?.[0]?.href || null,
    extra: {
      sport,
      competitors,
      broadcasts: broadcast,
      venue: comp?.venue?.fullName || null,
    },
    source: "espn-public",
  });
}
