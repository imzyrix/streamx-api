import { cachedProviderCall, fetchJsonSafe } from "../resilience.js";
import { createRecord } from "../schema.js";

const IPTV_API = "https://iptv-org.github.io/api";

export const iptvorgAdapter = {
  id: "iptv-org",
  name: "iptv-org",
  website: "https://iptv-org.github.io",
  auth: "none",
  rateLimit: "Static GitHub Pages JSON API; cached 24h",
  license: "Public domain / Unlicense (channel directory metadata)",
  limitations: "Provides channel directory metadata and publicly listed stream URLs; StreamX does not host or guarantee stream uptime.",
  supportedTypes: ["live"],
  supportedCategories: ["live-channels-radio", "live-entertainment"],
  operations: ["search", "discover"],
  timeoutMs: 12000,
  cacheTtl: 86400,

  async listChannels(context, { query, country, category, limit = 30, offset = 0 }) {
    const res = await cachedProviderCall(
      context,
      { providerId: "iptv-org", cacheKey: `${IPTV_API}/channels.json`, ttlSec: 86400 },
      () => fetchJsonSafe(`${IPTV_API}/channels.json`, { timeoutMs: 12000 }),
    );
    const channels = Array.isArray(res.data) ? res.data : [];
    const q = query ? query.toLowerCase() : null;
    const c = country ? country.toUpperCase() : null;
    const cat = category ? category.toLowerCase() : null;

    const filtered = channels.filter((ch) => {
      if (c && String(ch.country || "").toUpperCase() !== c) return false;
      if (cat && !(Array.isArray(ch.categories) && ch.categories.some((x) => x.toLowerCase() === cat))) return false;
      if (q && !String(ch.name || "").toLowerCase().includes(q)) return false;
      return true;
    });

    const page = filtered.slice(offset, offset + limit).map(shapeChannel);
    return { items: page, total: filtered.length, cache: res.cache, stale: res.stale };
  },

  async healthCheck() {
    const started = Date.now();
    const data = await fetchJsonSafe(`${IPTV_API}/categories.json`, { timeoutMs: 6000, retries: 0 });
    return { ok: Array.isArray(data) && data.length > 0, latencyMs: Date.now() - started };
  },
};

function shapeChannel(ch) {
  return createRecord({
    id: ch.id,
    title: ch.name || null,
    alternativeTitles: Array.isArray(ch.alt_names) ? ch.alt_names : [],
    type: "live",
    category: "live-channels-radio",
    format: "tv-channel",
    genres: Array.isArray(ch.categories) ? ch.categories : [],
    country: ch.country || null,
    status: ch.closed ? "closed" : "active",
    images: { logo: ch.logo || null, poster: ch.logo || null },
    studios: ch.network ? [ch.network] : [],
    externalIds: { iptvOrg: ch.id },
    officialWebsite: ch.website || null,
    extra: {
      isNsfw: Boolean(ch.is_nsfw),
      launched: ch.launched || null,
      subdivision: ch.subdivision || null,
    },
    source: "iptv-org",
  });
}
