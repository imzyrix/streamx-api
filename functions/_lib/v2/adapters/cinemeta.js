import { CINEMETA, normalizeType } from "../../upstream.js";
import { imageManifest, proxyStillUrl, stillTemplate, STILL_SIZES } from "../../images.js";
import { cachedProviderCall, fetchJsonSafe } from "../resilience.js";
import { createRecord } from "../schema.js";

export const cinemetaAdapter = {
  id: "cinemeta",
  name: "Cinemeta",
  website: "https://v3-cinemeta.strem.io",
  auth: "none",
  rateLimit: "Community-hosted; cached aggressively at edge",
  license: "Community Stremio metadata addon",
  limitations: "Covers movies and series primarily with IMDb IDs; limited regional/indie coverage compared to Wikidata.",
  supportedTypes: ["movie", "series"],
  supportedCategories: ["movies", "tv-series", "animation-cartoons", "documentaries", "kids-family", "other-entertainment"],
  operations: ["search", "details", "trending", "discover", "episodes", "images"],
  timeoutMs: 8000,
  cacheTtl: 21600,

  async search(context, { query, type = "movie", skip = 0, limit = 20 }) {
    const mediaType = normalizeType(type);
    const extra = [`search=${encodeURIComponent(query)}`];
    if (skip > 0) extra.push(`skip=${Number(skip)}`);
    const url = `${CINEMETA}/catalog/${mediaType}/top/${extra.join("&")}.json`;
    const res = await cachedProviderCall(
      context,
      { providerId: "cinemeta", cacheKey: url, ttlSec: 21600 },
      () => fetchJsonSafe(url, { timeoutMs: 8000 }),
    );
    const metas = Array.isArray(res.data?.metas) ? res.data.metas.slice(0, limit) : [];
    return {
      items: metas.map((m) => shapeCatalogMeta(m, mediaType)),
      cache: res.cache,
      stale: res.stale,
    };
  },

  async trending(context, { type = "movie", limit = 20, genre, skip = 0 }) {
    const mediaType = normalizeType(type);
    const parts = [];
    if (genre) parts.push(`genre=${encodeURIComponent(genre)}`);
    if (skip > 0) parts.push(`skip=${Number(skip)}`);
    const extra = parts.length ? `/${parts.join("&")}` : "";
    const url = `${CINEMETA}/catalog/${mediaType}/top${extra}.json`;
    const res = await cachedProviderCall(
      context,
      { providerId: "cinemeta", cacheKey: url, ttlSec: 21600 },
      () => fetchJsonSafe(url, { timeoutMs: 8000 }),
    );
    const metas = Array.isArray(res.data?.metas) ? res.data.metas.slice(0, limit) : [];
    return {
      items: metas.map((m) => shapeCatalogMeta(m, mediaType)),
      cache: res.cache,
      stale: res.stale,
    };
  },

  async details(context, { type = "movie", id, origin = "https://api.streamx.qzz.io" }) {
    const mediaType = normalizeType(type);
    const url = `${CINEMETA}/meta/${mediaType}/${encodeURIComponent(id)}.json`;
    const res = await cachedProviderCall(
      context,
      { providerId: "cinemeta", cacheKey: url, ttlSec: 86400 },
      () => fetchJsonSafe(url, { timeoutMs: 8000 }),
    );
    const meta = res.data?.meta;
    if (!meta) return { item: null, cache: res.cache, stale: res.stale };
    return { item: shapeFullMeta(meta, mediaType, origin), cache: res.cache, stale: res.stale };
  },

  async healthCheck() {
    const started = Date.now();
    const data = await fetchJsonSafe(`${CINEMETA}/manifest.json`, { timeoutMs: 5000, retries: 0 });
    return { ok: Boolean(data && data.id), latencyMs: Date.now() - started };
  },
};

function shapeCatalogMeta(meta, type) {
  const imdb = meta.imdb_id || (/^tt\d+$/i.test(String(meta.id || "")) ? meta.id : null);
  const year = meta.releaseInfo ? Number(String(meta.releaseInfo).slice(0, 4)) : null;
  return createRecord({
    id: imdb || meta.id,
    title: meta.name || null,
    description: meta.description || null,
    type,
    genres: Array.isArray(meta.genres) ? meta.genres : [],
    releaseYear: Number.isFinite(year) ? year : null,
    rating: meta.imdbRating != null ? Number(meta.imdbRating) : null,
    images: {
      poster: meta.poster || null,
      backdrop: meta.background || null,
      logo: meta.logo || null,
    },
    externalIds: { imdb },
    source: "cinemeta",
  });
}

function shapeFullMeta(meta, type, origin) {
  const imdb = meta.imdb_id || (/^tt\d+$/i.test(String(meta.id || "")) ? meta.id : null);
  const year = meta.year ? Number(String(meta.year).slice(0, 4)) : meta.releaseInfo ? Number(String(meta.releaseInfo).slice(0, 4)) : null;
  const runtimeMatch = String(meta.runtime || "").match(/\d+/);
  const episodes = Array.isArray(meta.videos)
    ? meta.videos.map((v) => ({
        id: v.id || null,
        season: v.season ?? null,
        episode: v.number ?? null,
        title: v.title || v.name || null,
        overview: v.overview || null,
        released: v.released || null,
        still: imdb && v.season != null && v.number != null ? proxyStillUrl(origin, imdb, v.season, v.number, "w780") : null,
      }))
    : [];
  const seasons = [...new Set(episodes.map((e) => Number(e.season)).filter((n) => Number.isFinite(n)))].sort((a, b) => a - b);

  return createRecord({
    id: imdb || meta.id,
    title: meta.name || null,
    description: meta.description || null,
    type,
    genres: Array.isArray(meta.genres) ? meta.genres : [],
    country: meta.country || null,
    releaseDate: meta.released || null,
    releaseYear: Number.isFinite(year) ? year : null,
    runtime: runtimeMatch ? Number(runtimeMatch[0]) : null,
    rating: meta.imdbRating != null ? Number(meta.imdbRating) : null,
    images: {
      poster: meta.poster || null,
      backdrop: meta.background || null,
      logo: meta.logo || null,
      manifest: imdb ? imageManifest(imdb, origin) : null,
    },
    cast: Array.isArray(meta.cast) ? meta.cast.map((name) => ({ name, role: "actor" })) : [],
    crew: [
      ...(Array.isArray(meta.director) ? meta.director.map((name) => ({ name, role: "director" })) : []),
      ...(Array.isArray(meta.writer) ? meta.writer.map((name) => ({ name, role: "writer" })) : []),
    ],
    episodes,
    seasons,
    externalIds: {
      imdb,
      tmdb: meta.moviedb_id != null ? String(meta.moviedb_id) : null,
      tvdb: meta.tvdb_id != null ? String(meta.tvdb_id) : null,
    },
    extra: episodes.length && imdb ? { stillSizes: STILL_SIZES, stillTemplate: stillTemplate(imdb, origin) } : undefined,
    source: "cinemeta",
  });
}
