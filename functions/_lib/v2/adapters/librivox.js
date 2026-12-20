import { stripHtml } from "../../scrape.js";
import { cachedProviderCall, fetchJsonSafe } from "../resilience.js";
import { createRecord } from "../schema.js";

const LIBRIVOX = "https://librivox.org/api/feed/audiobooks";

export const librivoxAdapter = {
  id: "librivox",
  name: "LibriVox",
  website: "https://librivox.org",
  auth: "none",
  rateLimit: "Public RSS/JSON feed API",
  license: "Public Domain (LibriVox recordings)",
  limitations: "Public-domain audiobooks only; search matches title prefix.",
  supportedTypes: ["book"],
  supportedCategories: ["books-literature"],
  operations: ["search", "details"],
  timeoutMs: 8000,
  cacheTtl: 86400,

  async search(context, { query, limit = 15, offset = 0 }) {
    const url = `${LIBRIVOX}/?title=${encodeURIComponent(`^${query}`)}&format=json&limit=${Math.min(limit, 25)}&offset=${offset}`;
    const res = await cachedProviderCall(
      context,
      { providerId: "librivox", cacheKey: url, ttlSec: 21600 },
      () => fetchJsonSafe(url, { timeoutMs: 8000 }),
    );
    const books = Array.isArray(res.data?.books) ? res.data.books : [];
    return { items: books.map(shapeAudiobook), cache: res.cache, stale: res.stale };
  },

  async details(context, { id }) {
    const clean = String(id || "").replace(/^lv:/i, "").trim();
    if (!/^\d+$/.test(clean)) return { item: null, cache: "SKIP", stale: false };
    const url = `${LIBRIVOX}/?id=${clean}&format=json&extended=1`;
    const res = await cachedProviderCall(
      context,
      { providerId: "librivox", cacheKey: url, ttlSec: 86400 },
      () => fetchJsonSafe(url, { timeoutMs: 8000 }),
    );
    const book = Array.isArray(res.data?.books) ? res.data.books[0] : null;
    if (!book) return { item: null, cache: res.cache, stale: res.stale };
    return { item: shapeAudiobook(book), cache: res.cache, stale: res.stale };
  },

  async healthCheck() {
    const started = Date.now();
    const data = await fetchJsonSafe(`${LIBRIVOX}/?id=52&format=json`, { timeoutMs: 6000, retries: 0 });
    return { ok: Array.isArray(data?.books), latencyMs: Date.now() - started };
  },
};

function shapeAudiobook(b) {
  const creators = Array.isArray(b.authors)
    ? b.authors.map((a) => ({ name: [a.first_name, a.last_name].filter(Boolean).join(" "), role: "author" })).filter((a) => a.name)
    : [];
  const runtimeMin = b.totaltimesecs ? Math.round(Number(b.totaltimesecs) / 60) : null;
  return createRecord({
    id: `lv:${b.id}`,
    title: b.title || null,
    description: stripHtml(b.description),
    type: "book",
    category: "books-literature",
    format: "audiobook",
    genres: Array.isArray(b.genres) ? b.genres.map((g) => g.name).filter(Boolean) : [],
    tags: ["audiobook", "public-domain"],
    language: b.language || null,
    runtime: Number.isFinite(runtimeMin) ? runtimeMin : null,
    creators,
    externalIds: { librivox: String(b.id) },
    officialWebsite: b.url_librivox || null,
    extra: {
      rssUrl: b.url_rss || null,
      zipUrl: b.url_zip_file || null,
      archiveUrl: b.url_iarchive || null,
    },
    source: "librivox",
  });
}
