import { cachedProviderCall, fetchJsonSafe } from "../resilience.js";
import { createRecord } from "../schema.js";

const OL = "https://openlibrary.org";
const COVERS = "https://covers.openlibrary.org";

export const openlibraryAdapter = {
  id: "openlibrary",
  name: "Open Library",
  website: "https://openlibrary.org",
  auth: "none",
  rateLimit: "Polite usage with User-Agent; cached at edge",
  license: "Open Library / Internet Archive (CC0 metadata)",
  limitations: "Book/author metadata and covers only; no full commercial ebook text.",
  supportedTypes: ["book", "person"],
  supportedCategories: ["books-literature"],
  operations: ["search", "details", "trending", "images"],
  timeoutMs: 8000,
  cacheTtl: 86400,

  async search(context, { query, subject, limit = 15, page = 1 }) {
    const q = subject ? `${query} subject:${subject}` : query;
    const url = `${OL}/search.json?q=${encodeURIComponent(q)}&limit=${Math.min(limit, 25)}&page=${page}`;
    const res = await cachedProviderCall(
      context,
      { providerId: "openlibrary", cacheKey: url, ttlSec: 21600 },
      () => fetchJsonSafe(url, { timeoutMs: 8000 }),
    );
    const docs = Array.isArray(res.data?.docs) ? res.data.docs : [];
    return { items: docs.map(shapeSearchDoc), cache: res.cache, stale: res.stale };
  },

  async trending(context, { limit = 20 }) {
    const url = `${OL}/trending/daily.json?limit=${Math.min(limit, 25)}`;
    const res = await cachedProviderCall(
      context,
      { providerId: "openlibrary", cacheKey: url, ttlSec: 14400 },
      () => fetchJsonSafe(url, { timeoutMs: 8000 }),
    );
    const works = Array.isArray(res.data?.works) ? res.data.works.slice(0, limit) : [];
    return { items: works.map(shapeSearchDoc), cache: res.cache, stale: res.stale };
  },

  async details(context, { id }) {
    const clean = String(id || "").trim().replace(/^\/works\//i, "");
    if (!/^OL\d+[WMA]$/i.test(clean)) return { item: null, cache: "SKIP", stale: false };
    const path = clean.endsWith("A") ? `/authors/${clean}.json` : `/works/${clean}.json`;
    const url = `${OL}${path}`;
    const res = await cachedProviderCall(
      context,
      { providerId: "openlibrary", cacheKey: url, ttlSec: 86400 },
      () => fetchJsonSafe(url, { timeoutMs: 8000 }),
    );
    if (!res.data) return { item: null, cache: res.cache, stale: res.stale };
    if (clean.endsWith("A")) return { item: shapeAuthor(res.data, clean), cache: res.cache, stale: res.stale };
    return { item: shapeWork(res.data, clean), cache: res.cache, stale: res.stale };
  },

  async healthCheck() {
    const started = Date.now();
    const data = await fetchJsonSafe(`${OL}/works/OL45804W.json`, { timeoutMs: 5000, retries: 0 });
    return { ok: Boolean(data && data.title), latencyMs: Date.now() - started };
  },
};

function shapeSearchDoc(doc) {
  const workId = doc.key ? String(doc.key).replace(/^\/works\//, "") : null;
  const coverId = doc.cover_i || doc.cover_id;
  const poster = coverId ? `${COVERS}/b/id/${coverId}-L.jpg` : null;
  const authors = Array.isArray(doc.author_name) ? doc.author_name.map((name) => ({ name, role: "author" })) : [];
  return createRecord({
    id: workId || doc.title,
    title: doc.title || null,
    type: "book",
    category: "books-literature",
    format: "book",
    genres: Array.isArray(doc.subject) ? doc.subject.slice(0, 6) : [],
    language: Array.isArray(doc.language) ? doc.language[0] : null,
    releaseYear: doc.first_publish_year ?? null,
    rating: doc.ratings_average != null ? Number(Number(doc.ratings_average).toFixed(1)) : null,
    votes: doc.ratings_count ?? null,
    images: { poster },
    creators: authors,
    publishers: Array.isArray(doc.publisher) ? doc.publisher.slice(0, 5) : [],
    externalIds: { openlibrary: workId },
    officialWebsite: workId ? `${OL}/works/${workId}` : null,
    source: "openlibrary",
  });
}

function shapeWork(work, id) {
  const desc = typeof work.description === "string" ? work.description : work.description?.value || null;
  const coverId = Array.isArray(work.covers) ? work.covers[0] : null;
  return createRecord({
    id,
    title: work.title || null,
    description: desc,
    type: "book",
    category: "books-literature",
    format: "book",
    genres: Array.isArray(work.subjects) ? work.subjects.slice(0, 10) : [],
    releaseDate: work.first_publish_date || null,
    images: { poster: coverId ? `${COVERS}/b/id/${coverId}-L.jpg` : null },
    externalIds: { openlibrary: id },
    officialWebsite: `${OL}/works/${id}`,
    source: "openlibrary",
  });
}

function shapeAuthor(author, id) {
  const bio = typeof author.bio === "string" ? author.bio : author.bio?.value || null;
  const photoId = Array.isArray(author.photos) ? author.photos[0] : null;
  return createRecord({
    id,
    title: author.name || null,
    description: bio,
    type: "person",
    category: "books-literature",
    format: "author",
    releaseDate: author.birth_date || null,
    images: { poster: photoId ? `${COVERS}/a/id/${photoId}-L.jpg` : null },
    externalIds: { openlibrary: id },
    officialWebsite: `${OL}/authors/${id}`,
    source: "openlibrary",
  });
}
