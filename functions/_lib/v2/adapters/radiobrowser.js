import { cachedProviderCall, fetchJsonSafe } from "../resilience.js";
import { createRecord } from "../schema.js";

const RB_API = "https://de1.api.radio-browser.info/json";

export const radiobrowserAdapter = {
  id: "radiobrowser",
  name: "Radio Browser",
  website: "https://www.radio-browser.info",
  auth: "none",
  rateLimit: "Community-operated public API; polite User-Agent required",
  license: "Public Domain / Open Data",
  limitations: "Directory metadata and station stream URLs only; station uptime varies by broadcaster.",
  supportedTypes: ["live"],
  supportedCategories: ["live-channels-radio"],
  operations: ["search", "trending", "discover"],
  timeoutMs: 8000,
  cacheTtl: 3600,

  async listStations(context, { query, country, tag, limit = 25, offset = 0 }) {
    const params = new URLSearchParams({
      limit: String(Math.min(limit, 50)),
      offset: String(offset),
      hidebroken: "true",
      order: query ? "votes" : "clickcount",
      reverse: "true",
    });
    if (query) params.set("name", query);
    if (country) params.set("countrycode", country.toUpperCase());
    if (tag) params.set("tag", tag);

    const url = `${RB_API}/stations/search?${params.toString()}`;
    const res = await cachedProviderCall(
      context,
      { providerId: "radiobrowser", cacheKey: url, ttlSec: 3600 },
      () => fetchJsonSafe(url, { timeoutMs: 8000 }),
    );
    const list = Array.isArray(res.data) ? res.data : [];
    return { items: list.map(shapeStation), cache: res.cache, stale: res.stale };
  },

  async healthCheck() {
    const started = Date.now();
    const data = await fetchJsonSafe(`${RB_API}/stats`, { timeoutMs: 5000, retries: 0 });
    return { ok: Boolean(data && data.stations), latencyMs: Date.now() - started };
  },
};

function shapeStation(st) {
  return createRecord({
    id: st.stationuuid,
    title: st.name || null,
    type: "live",
    category: "live-channels-radio",
    format: "radio",
    tags: st.tags ? String(st.tags).split(",").map((s) => s.trim()).filter(Boolean).slice(0, 8) : [],
    language: st.language || null,
    country: st.countrycode || null,
    popularity: st.clickcount ?? null,
    votes: st.votes ?? null,
    images: { logo: st.favicon || null, poster: st.favicon || null },
    externalIds: { radiobrowser: st.stationuuid },
    officialWebsite: st.homepage || null,
    extra: {
      streamUrl: st.url_resolved || st.url || null,
      codec: st.codec || null,
      bitrate: st.bitrate ?? null,
      countryName: st.country || null,
    },
    source: "radiobrowser",
  });
}
