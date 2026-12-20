import { cachedProviderCall, fetchJsonSafe } from "../resilience.js";
import { createRecord } from "../schema.js";

const JOLPICA = "https://api.jolpi.ca/ergast/f1";

export const jolpicaAdapter = {
  id: "jolpica",
  name: "Jolpica F1",
  website: "https://api.jolpi.ca",
  auth: "none",
  rateLimit: "4 req/sec burst, 500 req/hour",
  license: "Open Ergast-compatible Formula 1 API",
  limitations: "Formula 1 motorsport data only (1950–present).",
  supportedTypes: ["sports"],
  supportedCategories: ["sports", "live-entertainment"],
  operations: ["search", "details", "trending", "discover"],
  timeoutMs: 8000,
  cacheTtl: 14400,

  async currentSeasonRaces(context, { season = "current", limit = 25 }) {
    const url = `${JOLPICA}/${encodeURIComponent(season)}.json?limit=${limit}`;
    const res = await cachedProviderCall(
      context,
      { providerId: "jolpica", cacheKey: url, ttlSec: 14400 },
      () => fetchJsonSafe(url, { timeoutMs: 8000 }),
    );
    const races = res.data?.MRData?.RaceTable?.Races || [];
    return { items: races.map(shapeRace), cache: res.cache, stale: res.stale };
  },

  async driverStandings(context, { season = "current" }) {
    const url = `${JOLPICA}/${encodeURIComponent(season)}/driverstandings.json`;
    const res = await cachedProviderCall(
      context,
      { providerId: "jolpica", cacheKey: url, ttlSec: 7200 },
      () => fetchJsonSafe(url, { timeoutMs: 8000 }),
    );
    const lists = res.data?.MRData?.StandingsTable?.StandingsLists || [];
    return {
      standings: lists[0]?.DriverStandings || [],
      season: lists[0]?.season || season,
      round: lists[0]?.round || null,
      cache: res.cache,
      stale: res.stale,
    };
  },

  async details(context, { id }) {
    const clean = String(id || "").trim();
    const match = /^f1:(\d{4}):(\d+)$/i.exec(clean);
    if (match) {
      const [, season, round] = match;
      const url = `${JOLPICA}/${season}/${round}/results.json`;
      const res = await cachedProviderCall(
        context,
        { providerId: "jolpica", cacheKey: url, ttlSec: 14400 },
        () => fetchJsonSafe(url, { timeoutMs: 8000 }),
      );
      const race = res.data?.MRData?.RaceTable?.Races?.[0];
      if (!race) return { item: null, cache: res.cache, stale: res.stale };
      return { item: shapeRace(race), cache: res.cache, stale: res.stale };
    }
    if (/^f1:standings(?::(\d{4}))?$/i.test(clean)) {
      const season = clean.split(":")[2] || "current";
      const data = await this.driverStandings(context, { season });
      return {
        item: createRecord({
          id: `f1:standings:${season}`,
          title: `Formula 1 ${data.season} Driver Standings`,
          type: "sports",
          category: "sports",
          format: "standings",
          genres: ["Motorsport", "Formula 1"],
          releaseYear: Number(data.season) || null,
          extra: { standings: data.standings, round: data.round },
          source: "jolpica",
        }),
        cache: data.cache,
        stale: data.stale,
      };
    }
    return { item: null, cache: "SKIP", stale: false };
  },

  async healthCheck() {
    const started = Date.now();
    const data = await fetchJsonSafe(`${JOLPICA}/current.json?limit=1`, { timeoutMs: 5000, retries: 0 });
    return { ok: Boolean(data?.MRData), latencyMs: Date.now() - started };
  },
};

function shapeRace(race) {
  const id = `f1:${race.season}:${race.round}`;
  return createRecord({
    id,
    title: race.raceName || null,
    description: race.Circuit?.circuitName ? `${race.Circuit.circuitName} (${race.Circuit.Location?.locality || ""}, ${race.Circuit.Location?.country || ""})` : null,
    type: "sports",
    category: "sports",
    format: "f1",
    genres: ["Motorsport", "Formula 1"],
    tags: ["f1", "formula-1"],
    country: race.Circuit?.Location?.country || null,
    releaseDate: race.date || null,
    releaseYear: race.season ? Number(race.season) : null,
    externalIds: { jolpica: id },
    officialWebsite: race.url || null,
    extra: {
      season: race.season,
      round: race.round,
      time: race.time || null,
      circuit: race.Circuit || null,
      results: race.Results || undefined,
    },
    source: "jolpica",
  });
}
