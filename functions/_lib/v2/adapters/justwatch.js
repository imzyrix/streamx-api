import { justWatchOffers } from "../../watch.js";
import { cachedProviderCall } from "../resilience.js";

export const justwatchAdapter = {
  id: "justwatch",
  name: "JustWatch",
  website: "https://www.justwatch.com",
  auth: "none",
  rateLimit: "Public GraphQL endpoint; cached 24h",
  license: "Public JustWatch web offers",
  limitations: "Title-matched by name + year + country; not all regions have complete coverage.",
  supportedTypes: ["movie", "series"],
  supportedCategories: ["movies", "tv-series", "animation-cartoons", "documentaries", "kids-family", "other-entertainment"],
  operations: ["availability"],
  timeoutMs: 10000,
  cacheTtl: 86400,

  async availability(context, { title, year, type, country = "US" }) {
    const key = `justwatch:${country.toUpperCase()}:${type}:${String(title || "").toLowerCase()}:${year || ""}`;
    return cachedProviderCall(
      context,
      { providerId: "justwatch", cacheKey: key, ttlSec: 86400 },
      () => justWatchOffers(context, { title, year, type, country }),
    );
  },
};
