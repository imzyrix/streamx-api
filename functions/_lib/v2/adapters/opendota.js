import { cachedProviderCall, fetchJsonSafe } from "../resilience.js";
import { createRecord } from "../schema.js";

const OPENDOTA = "https://api.opendota.com/api";

export const opendotaAdapter = {
  id: "opendota",
  name: "OpenDota",
  website: "https://www.opendota.com",
  auth: "none",
  rateLimit: "60 requests per minute (free tier without key)",
  license: "OpenDota Public API",
  limitations: "Dota 2 esports pro matches only; other esports titles (LoL/Valorant) require developer keys.",
  supportedTypes: ["sports"],
  supportedCategories: ["sports", "live-entertainment"],
  operations: ["trending", "discover", "details"],
  timeoutMs: 8000,
  cacheTtl: 1800,

  async proMatches(context, { limit = 15 }) {
    const url = `${OPENDOTA}/proMatches`;
    const res = await cachedProviderCall(
      context,
      { providerId: "opendota", cacheKey: url, ttlSec: 1800 },
      () => fetchJsonSafe(url, { timeoutMs: 8000 }),
    );
    const list = Array.isArray(res.data) ? res.data.slice(0, limit) : [];
    return { items: list.map(shapeMatch), cache: res.cache, stale: res.stale };
  },

  async healthCheck() {
    const started = Date.now();
    const data = await fetchJsonSafe(`${OPENDOTA}/proMatches`, { timeoutMs: 5000, retries: 0 });
    return { ok: Array.isArray(data), latencyMs: Date.now() - started };
  },
};

function shapeMatch(m) {
  const rad = m.radiant_name || "Radiant";
  const dire = m.dire_name || "Dire";
  const date = m.start_time ? new Date(m.start_time * 1000).toISOString() : null;
  return createRecord({
    id: `dota:${m.match_id}`,
    title: `${rad} vs ${dire}`,
    description: m.league_name || "Dota 2 Pro Match",
    type: "sports",
    category: "sports",
    format: "esports",
    genres: ["Esports", "Dota 2"],
    tags: ["esports", "dota2"],
    releaseDate: date,
    releaseYear: date ? Number(date.slice(0, 4)) : null,
    runtime: m.duration ? Math.round(m.duration / 60) : null,
    status: "finished",
    externalIds: { opendota: String(m.match_id) },
    officialWebsite: `https://www.opendota.com/matches/${m.match_id}`,
    extra: {
      league: m.league_name || null,
      radiantScore: m.radiant_score ?? null,
      direScore: m.dire_score ?? null,
      radiantWin: m.radiant_win ?? null,
    },
    source: "opendota",
  });
}
