import { imdbSearch } from "../../enrich.js";
import { cachedProviderCall } from "../resilience.js";
import { createRecord } from "../schema.js";

export const imdbSuggestionAdapter = {
  id: "imdb-suggestion",
  name: "IMDb Suggestion",
  website: "https://www.imdb.com",
  auth: "none",
  rateLimit: "Public autocomplete CDN; cached at edge",
  license: "Public IMDb suggestion JSON",
  limitations: "Autocomplete-only (max ~10 items); full IMDb HTML pages are bot-blocked.",
  supportedTypes: ["movie", "series"],
  supportedCategories: ["movies", "tv-series", "animation-cartoons", "documentaries", "kids-family", "other-entertainment"],
  operations: ["search"],
  timeoutMs: 6000,
  cacheTtl: 21600,

  async search(context, { query, type, limit = 10 }) {
    const key = `imdb-sugg:${query.toLowerCase()}`;
    const res = await cachedProviderCall(
      context,
      { providerId: "imdb-suggestion", cacheKey: key, ttlSec: 21600 },
      () => imdbSearch(context, query),
    );
    const items = Array.isArray(res.data) ? res.data : [];
    const filtered = items
      .filter((item) => /^tt\d+$/i.test(String(item.id || "")))
      .filter((item) => {
        if (!type) return true;
        const kind = String(item.type || "").toLowerCase();
        if (type === "series") return kind.includes("series") || kind.includes("tv");
        return !kind.includes("series");
      })
      .slice(0, limit)
      .map((item) => {
        const kind = String(item.type || "").toLowerCase();
        const itemType = kind.includes("series") || kind.includes("tv") ? "series" : "movie";
        return createRecord({
          id: item.id,
          title: item.title || null,
          type: itemType,
          releaseYear: item.year ?? null,
          popularity: item.rank ?? null,
          images: { poster: item.image || null },
          cast: item.stars ? item.stars.split(",").map((s) => ({ name: s.trim(), role: "actor" })) : [],
          externalIds: { imdb: item.id },
          source: "imdb-suggestion",
        });
      });

    return { items: filtered, cache: res.cache, stale: res.stale };
  },
};
