import { cachedProviderCall, fetchJsonSafe } from "../resilience.js";
import { createRecord } from "../schema.js";

const GUTENDEX = "https://gutendex.com";

export const gutendexAdapter = {
  id: "gutendex",
  name: "Gutendex",
  website: "https://gutendex.com",
  auth: "none",
  rateLimit: "Public Project Gutenberg metadata API",
  license: "MIT / Project Gutenberg public-domain works",
  limitations: "Public-domain works only (mostly pre-1929).",
  supportedTypes: ["book"],
  supportedCategories: ["books-literature"],
  operations: ["search", "details", "trending"],
  timeoutMs: 8000,
  cacheTtl: 86400,

  async search(context, { query, limit = 15 }) {
    const url = `${GUTENDEX}/books/?search=${encodeURIComponent(query)}`;
    const res = await cachedProviderCall(
      context,
      { providerId: "gutendex", cacheKey: url, ttlSec: 21600 },
      () => fetchJsonSafe(url, { timeoutMs: 8000 }),
    );
    const results = Array.isArray(res.data?.results) ? res.data.results.slice(0, limit) : [];
    return { items: results.map(shapeBook), cache: res.cache, stale: res.stale };
  },

  async trending(context, { limit = 20 }) {
    const url = `${GUTENDEX}/books/?sort=popular`;
    const res = await cachedProviderCall(
      context,
      { providerId: "gutendex", cacheKey: url, ttlSec: 21600 },
      () => fetchJsonSafe(url, { timeoutMs: 8000 }),
    );
    const results = Array.isArray(res.data?.results) ? res.data.results.slice(0, limit) : [];
    return { items: results.map(shapeBook), cache: res.cache, stale: res.stale };
  },

  async details(context, { id }) {
    const numId = Number(id);
    if (!Number.isFinite(numId) || numId <= 0) return { item: null, cache: "SKIP", stale: false };
    const url = `${GUTENDEX}/books/${numId}/`;
    const res = await cachedProviderCall(
      context,
      { providerId: "gutendex", cacheKey: url, ttlSec: 86400 },
      () => fetchJsonSafe(url, { timeoutMs: 8000 }),
    );
    if (!res.data || !res.data.id) return { item: null, cache: res.cache, stale: res.stale };
    return { item: shapeBook(res.data), cache: res.cache, stale: res.stale };
  },

  async healthCheck() {
    const started = Date.now();
    const data = await fetchJsonSafe(`${GUTENDEX}/books/1342/`, { timeoutMs: 6000, retries: 0 });
    return { ok: Boolean(data && data.id), latencyMs: Date.now() - started };
  },
};

function shapeBook(book) {
  const authors = Array.isArray(book.authors) ? book.authors.map((a) => ({ name: a.name, role: "author" })) : [];
  const cover = book.formats?.["image/jpeg"] || null;
  return createRecord({
    id: String(book.id),
    title: book.title || null,
    type: "book",
    category: "books-literature",
    format: "ebook",
    genres: Array.isArray(book.subjects) ? book.subjects.slice(0, 8) : [],
    tags: Array.isArray(book.bookshelves) ? book.bookshelves : ["public-domain"],
    language: Array.isArray(book.languages) ? book.languages[0] : null,
    popularity: book.download_count ?? null,
    images: { poster: cover },
    creators: authors,
    externalIds: { gutendex: String(book.id), gutenberg: String(book.id) },
    officialWebsite: `https://www.gutenberg.org/ebooks/${book.id}`,
    extra: { downloadCount: book.download_count ?? null, formats: book.formats || {} },
    source: "gutendex",
  });
}
