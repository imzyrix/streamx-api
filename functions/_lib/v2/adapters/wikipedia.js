import { wikipediaSummary } from "../../enrich.js";
import { cachedProviderCall, fetchJsonSafe } from "../resilience.js";

const WIKI_API = "https://en.wikipedia.org/w/api.php";

export const wikipediaAdapter = {
  id: "wikipedia",
  name: "Wikipedia",
  website: "https://en.wikipedia.org",
  auth: "none",
  rateLimit: "Generous for polite User-Agent; cached 7 days",
  license: "CC BY-SA 4.0",
  limitations: "Text summaries and thumbnails only; English Wikipedia by default.",
  supportedTypes: ["movie", "series", "person", "music", "book", "vtuber", "sports"],
  supportedCategories: ["movies", "tv-series", "documentaries", "music", "books-literature", "vtubers-creators"],
  operations: ["search", "details"],
  timeoutMs: 7000,
  cacheTtl: 604800,

  async summary(context, title) {
    const key = `wikipedia:summary:${String(title || "").toLowerCase()}`;
    return cachedProviderCall(
      context,
      { providerId: "wikipedia", cacheKey: key, ttlSec: 604800 },
      () => wikipediaSummary(context, title),
    );
  },

  async search(context, { query, limit = 5 }) {
    const url = `${WIKI_API}?action=query&list=search&srsearch=${encodeURIComponent(query)}&srlimit=${limit}&format=json`;
    const res = await cachedProviderCall(
      context,
      { providerId: "wikipedia", cacheKey: url, ttlSec: 86400 },
      () => fetchJsonSafe(url, { timeoutMs: 7000 }),
    );
    const items = Array.isArray(res.data?.query?.search) ? res.data.query.search : [];
    return { items, cache: res.cache, stale: res.stale };
  },

  async healthCheck() {
    const started = Date.now();
    const data = await fetchJsonSafe("https://en.wikipedia.org/api/rest_v1/page/summary/Cinema", {
      timeoutMs: 5000,
      retries: 0,
    });
    return { ok: Boolean(data && data.title), latencyMs: Date.now() - started };
  },
};
