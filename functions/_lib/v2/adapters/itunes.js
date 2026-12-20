import { cachedProviderCall, fetchJsonSafe } from "../resilience.js";
import { createRecord } from "../schema.js";

const ITUNES_SEARCH = "https://itunes.apple.com/search";
const ITUNES_LOOKUP = "https://itunes.apple.com/lookup";

export const itunesAdapter = {
  id: "itunes",
  name: "Apple iTunes Search",
  website: "https://performance-partners.apple.com/search-api",
  auth: "none",
  rateLimit: "~20 calls per minute recommended; cached at edge",
  license: "Public iTunes Search API (metadata & preview URLs only)",
  limitations: "Metadata and 30s/90s preview URLs only, not full-length playback.",
  supportedTypes: ["music", "book", "video"],
  supportedCategories: ["music", "books-literature", "online-video"],
  operations: ["search", "details"],
  timeoutMs: 8000,
  cacheTtl: 21600,

  async search(context, { query, media = "music", entity, country = "US", limit = 15 }) {
    const params = new URLSearchParams({
      term: query,
      media,
      country: String(country || "US").toUpperCase(),
      limit: String(Math.min(limit, 25)),
    });
    if (entity) params.set("entity", entity);
    const url = `${ITUNES_SEARCH}?${params.toString()}`;
    const res = await cachedProviderCall(
      context,
      { providerId: "itunes", cacheKey: url, ttlSec: 21600 },
      () => fetchJsonSafe(url, { timeoutMs: 8000 }),
    );
    const list = Array.isArray(res.data?.results) ? res.data.results : [];
    return {
      items: list.map((item) => shapeItunesItem(item, media)).filter(Boolean),
      cache: res.cache,
      stale: res.stale,
    };
  },

  async details(context, { id }) {
    const clean = String(id || "").replace(/^itunes:/i, "").trim();
    if (!/^\d+$/.test(clean)) return { item: null, cache: "SKIP", stale: false };
    const url = `${ITUNES_LOOKUP}?id=${clean}`;
    const res = await cachedProviderCall(
      context,
      { providerId: "itunes", cacheKey: url, ttlSec: 86400 },
      () => fetchJsonSafe(url, { timeoutMs: 8000 }),
    );
    const first = Array.isArray(res.data?.results) ? res.data.results[0] : null;
    if (!first) return { item: null, cache: res.cache, stale: res.stale };
    return { item: shapeItunesItem(first, first.kind || first.wrapperType), cache: res.cache, stale: res.stale };
  },

  async healthCheck() {
    const started = Date.now();
    const data = await fetchJsonSafe(`${ITUNES_SEARCH}?term=daft+punk&media=music&limit=1`, { timeoutMs: 5000, retries: 0 });
    return { ok: Array.isArray(data?.results), latencyMs: Date.now() - started };
  },
};

function shapeItunesItem(item, media) {
  const id = item.trackId || item.collectionId || item.artistId;
  if (!id) return null;
  const kind = String(item.kind || item.wrapperType || media || "").toLowerCase();
  const isPodcast = kind.includes("podcast") || media === "podcast";
  const isAudiobook = kind.includes("audiobook") || media === "audiobook";
  const isMusicVideo = kind.includes("music-video") || media === "musicVideo";

  const type = isPodcast ? "video" : isAudiobook ? "book" : "music";
  const category = isPodcast ? "online-video" : isAudiobook ? "books-literature" : "music";
  const format = isPodcast
    ? "podcast"
    : isAudiobook
      ? "audiobook"
      : isMusicVideo
        ? "music-video"
        : item.wrapperType === "collection"
          ? "album"
          : "track";

  const artwork = (item.artworkUrl100 || item.artworkUrl60 || "").replace(/100x100bb/, "600x600bb") || null;
  const date = item.releaseDate || null;

  return createRecord({
    id: `itunes:${id}`,
    title: item.trackName || item.collectionName || item.artistName || null,
    description: item.description || item.shortDescription || item.longDescription || null,
    type,
    category,
    format,
    genres: [item.primaryGenreName, ...(Array.isArray(item.genres) ? item.genres : [])].filter(Boolean),
    tags: [format].filter(Boolean),
    country: item.country || null,
    releaseDate: date,
    releaseYear: date ? Number(String(date).slice(0, 4)) : null,
    runtime: item.trackTimeMillis ? Math.round(item.trackTimeMillis / 60000) : null,
    images: { poster: artwork, thumbnail: artwork },
    creators: item.artistName ? [{ name: item.artistName, role: isAudiobook ? "author" : "artist" }] : [],
    externalIds: { itunes: String(id) },
    officialWebsite: item.trackViewUrl || item.collectionViewUrl || item.artistViewUrl || null,
    extra: {
      feedUrl: item.feedUrl || null,
      previewUrl: item.previewUrl || null,
      trackCount: item.trackCount ?? null,
    },
    source: "itunes",
  });
}
