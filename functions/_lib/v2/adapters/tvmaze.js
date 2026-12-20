import { stripHtml } from "../../scrape.js";
import { cachedProviderCall, fetchJsonSafe } from "../resilience.js";
import { createRecord } from "../schema.js";

const TVMAZE = "https://api.tvmaze.com";

export const tvmazeAdapter = {
  id: "tvmaze",
  name: "TVmaze",
  website: "https://www.tvmaze.com/api",
  auth: "none",
  rateLimit: "20 calls per 10 seconds per IP",
  license: "CC BY-SA 4.0",
  limitations: "Television shows only (scripted, reality, talk, game shows, animation); no feature films.",
  supportedTypes: ["series"],
  supportedCategories: ["tv-series", "animation-cartoons", "documentaries", "kids-family", "other-entertainment"],
  operations: ["search", "details", "episodes", "credits"],
  timeoutMs: 8000,
  cacheTtl: 86400,

  async search(context, { query, limit = 15, language, showType, country, genre }) {
    const url = `${TVMAZE}/search/shows?q=${encodeURIComponent(query)}`;
    const res = await cachedProviderCall(
      context,
      { providerId: "tvmaze", cacheKey: url, ttlSec: 21600 },
      () => fetchJsonSafe(url, { timeoutMs: 8000 }),
    );
    const list = Array.isArray(res.data) ? res.data : [];
    let items = list.map((entry) => shapeShow(entry.show, entry.score)).filter(Boolean);
    items = filterTvMazeItems(items, { language, showType, country, genre });
    return {
      items: items.slice(0, limit),
      cache: res.cache,
      stale: res.stale,
    };
  },

  async discover(context, { page = 1, limit = 20, language, showType, country, genre }) {
    const tvmazePage = Math.max(0, Number(page) - 1);
    const url = `${TVMAZE}/shows?page=${tvmazePage}`;
    const res = await cachedProviderCall(
      context,
      { providerId: "tvmaze", cacheKey: url, ttlSec: 21600 },
      () => fetchJsonSafe(url, { timeoutMs: 9000 }),
    );
    const list = Array.isArray(res.data) ? res.data : [];
    let items = list.map((show) => shapeShow(show)).filter(Boolean);
    items = filterTvMazeItems(items, { language, showType, country, genre });
    return {
      items: items.slice(0, limit),
      cache: res.cache,
      stale: res.stale,
    };
  },

  async details(context, { id }) {
    const raw = String(id || "").trim();
    const isImdb = /^tt\d+$/i.test(raw);
    const isNumeric = /^\d+$/.test(raw);
    if (!isImdb && !isNumeric) return { item: null, cache: "SKIP", stale: false };

    const url = isImdb
      ? `${TVMAZE}/lookup/shows?imdb=${encodeURIComponent(raw)}`
      : `${TVMAZE}/shows/${encodeURIComponent(raw)}?embed[]=episodes&embed[]=cast`;

    const res = await cachedProviderCall(
      context,
      { providerId: "tvmaze", cacheKey: url, ttlSec: 86400 },
      () => fetchJsonSafe(url, { timeoutMs: 8000 }),
    );
    if (!res.data || !res.data.id) return { item: null, cache: res.cache, stale: res.stale };
    return { item: shapeShow(res.data), cache: res.cache, stale: res.stale };
  },

  async healthCheck() {
    const started = Date.now();
    const data = await fetchJsonSafe(`${TVMAZE}/shows/1`, { timeoutMs: 5000, retries: 0 });
    return { ok: Boolean(data && data.id), latencyMs: Date.now() - started };
  },
};

function shapeShow(show, searchScore = null) {
  if (!show || !show.id) return null;
  const imdb = show.externals?.imdb || null;
  const year = show.premiered ? Number(String(show.premiered).slice(0, 4)) : null;
  const episodes = Array.isArray(show._embedded?.episodes)
    ? show._embedded.episodes.map((ep) => ({
        id: String(ep.id),
        season: ep.season ?? null,
        episode: ep.number ?? null,
        title: ep.name || null,
        overview: stripHtml(ep.summary),
        released: ep.airstamp || ep.airdate || null,
        runtime: ep.runtime ?? null,
        still: ep.image?.original || ep.image?.medium || null,
      }))
    : [];
  const cast = Array.isArray(show._embedded?.cast)
    ? show._embedded.cast.map((c) => ({
        name: c.person?.name || null,
        character: c.character?.name || null,
        image: c.person?.image?.medium || null,
        role: "actor",
      }))
    : [];

  return createRecord({
    id: imdb || String(show.id),
    title: show.name || null,
    description: stripHtml(show.summary),
    type: "series",
    format: show.type || null,
    genres: Array.isArray(show.genres) ? show.genres : [],
    language: show.language || null,
    country: show.network?.country?.code || show.webChannel?.country?.code || null,
    releaseDate: show.premiered || null,
    releaseYear: Number.isFinite(year) ? year : null,
    status: show.status || null,
    runtime: show.runtime ?? show.averageRuntime ?? null,
    popularity: show.weight ?? searchScore ?? null,
    rating: show.rating?.average ?? null,
    images: {
      poster: show.image?.original || show.image?.medium || null,
    },
    cast,
    studios: [show.network?.name || show.webChannel?.name].filter(Boolean),
    episodes,
    externalIds: {
      imdb,
      tvmaze: String(show.id),
      tvdb: show.externals?.thetvdb != null ? String(show.externals.thetvdb) : null,
    },
    officialWebsite: show.officialSite || show.url || null,
    source: "tvmaze",
  });
}

const LANG_NAME_TO_CODE = {
  english: "en",
  korean: "ko",
  japanese: "ja",
  chinese: "zh",
  turkish: "tr",
  hindi: "hi",
  spanish: "es",
  french: "fr",
  german: "de",
};

function filterTvMazeItems(items, { language, showType, country, genre }) {
  return items.filter((item) => {
    if (country && String(item.country || "").toUpperCase() !== country.toUpperCase()) return false;
    if (language) {
      const target = language.toLowerCase();
      const itemLang = String(item.language || "").toLowerCase();
      const itemCode = LANG_NAME_TO_CODE[itemLang] || itemLang;
      if (itemCode !== target && !itemLang.startsWith(target)) return false;
    }
    if (showType && !String(item.format || "").toLowerCase().includes(showType.toLowerCase())) return false;
    if (genre && !(item.genres || []).some((g) => g.toLowerCase().includes(genre.toLowerCase()))) return false;
    return true;
  });
}
