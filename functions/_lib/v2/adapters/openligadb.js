import { cachedProviderCall, fetchJsonSafe } from "../resilience.js";
import { createRecord } from "../schema.js";

const OPENLIGA = "https://api.openligadb.de";

export const openligadbAdapter = {
  id: "openligadb",
  name: "OpenLigaDB",
  website: "https://www.openligadb.de",
  auth: "none",
  rateLimit: "Community-operated; ~60 req/min recommended",
  license: "Open community sports data",
  limitations: "Primarily European/German football (Bundesliga, DFB-Pokal, Champions League, etc.).",
  supportedTypes: ["sports"],
  supportedCategories: ["sports", "live-entertainment"],
  operations: ["search", "details", "trending", "discover"],
  timeoutMs: 8000,
  cacheTtl: 3600,

  async matches(context, { league = "bl1", season = new Date().getFullYear(), limit = 20 }) {
    const url = `${OPENLIGA}/getmatchdata/${encodeURIComponent(league)}/${encodeURIComponent(season)}`;
    const res = await cachedProviderCall(
      context,
      { providerId: "openligadb", cacheKey: url, ttlSec: 1800 },
      () => fetchJsonSafe(url, { timeoutMs: 8000 }),
    );
    const list = Array.isArray(res.data) ? res.data.slice(0, limit) : [];
    return { items: list.map(shapeMatch), cache: res.cache, stale: res.stale };
  },

  async table(context, { league = "bl1", season = new Date().getFullYear() }) {
    const url = `${OPENLIGA}/getbltable/${encodeURIComponent(league)}/${encodeURIComponent(season)}`;
    const res = await cachedProviderCall(
      context,
      { providerId: "openligadb", cacheKey: url, ttlSec: 3600 },
      () => fetchJsonSafe(url, { timeoutMs: 8000 }),
    );
    return { table: Array.isArray(res.data) ? res.data : [], cache: res.cache, stale: res.stale };
  },

  async details(context, { id }) {
    const clean = String(id || "").trim();
    const match = /^ol:(\d+)$/i.exec(clean);
    if (!match) return { item: null, cache: "SKIP", stale: false };
    const url = `${OPENLIGA}/getmatchdata/${match[1]}`;
    const res = await cachedProviderCall(
      context,
      { providerId: "openligadb", cacheKey: url, ttlSec: 1800 },
      () => fetchJsonSafe(url, { timeoutMs: 8000 }),
    );
    if (!res.data || !res.data.matchID) return { item: null, cache: res.cache, stale: res.stale };
    return { item: shapeMatch(res.data), cache: res.cache, stale: res.stale };
  },

  async healthCheck() {
    const started = Date.now();
    const data = await fetchJsonSafe(`${OPENLIGA}/getmatchdata/bl1`, { timeoutMs: 5000, retries: 0 });
    return { ok: Array.isArray(data), latencyMs: Date.now() - started };
  },
};

function shapeMatch(m) {
  const id = `ol:${m.matchID}`;
  const t1 = m.team1?.teamName || "TBD";
  const t2 = m.team2?.teamName || "TBD";
  const finalRes = Array.isArray(m.matchResults)
    ? m.matchResults.find((r) => r.resultTypeID === 2) || m.matchResults[m.matchResults.length - 1]
    : null;
  return createRecord({
    id,
    title: `${t1} vs ${t2}`,
    description: m.leagueName || null,
    type: "sports",
    category: "sports",
    format: "football",
    genres: ["Football"],
    tags: ["football", m.leagueShortcut].filter(Boolean),
    releaseDate: m.matchDateTimeUTC || m.matchDateTime || null,
    releaseYear: m.matchDateTime ? Number(String(m.matchDateTime).slice(0, 4)) : null,
    status: m.matchIsFinished ? "finished" : "scheduled",
    images: { logo: m.team1?.teamIconUrl || null, thumbnail: m.team2?.teamIconUrl || null },
    externalIds: { openligadb: String(m.matchID) },
    extra: {
      league: m.leagueName || null,
      leagueShortcut: m.leagueShortcut || null,
      score: finalRes ? `${finalRes.pointsTeam1} - ${finalRes.pointsTeam2}` : null,
      team1: m.team1 || null,
      team2: m.team2 || null,
    },
    source: "openligadb",
  });
}
