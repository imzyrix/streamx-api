import { cachedProviderCall, fetchJsonSafe } from "../resilience.js";
import { createRecord } from "../schema.js";

const ARCHIVE_SEARCH = "https://archive.org/advancedsearch.php";

export const archiveAdapter = {
  id: "internet-archive",
  name: "Internet Archive",
  website: "https://archive.org",
  auth: "none",
  rateLimit: "Public Advanced Search JSON API",
  license: "Public Domain / Creative Commons / Open Archive metadata",
  limitations: "Public-domain and open-archive media only (concerts, lectures, educational videos, short films, radio, audiobooks).",
  supportedTypes: ["video", "movie", "music", "book"],
  supportedCategories: ["online-video", "live-entertainment", "documentaries", "movies", "books-literature"],
  operations: ["search", "discover"],
  timeoutMs: 9000,
  cacheTtl: 21600,

  async search(context, { query, mediatype = "movies", subject, page = 1, limit = 15, type = "video", category = "online-video", format = null }) {
    const qParts = [query];
    if (mediatype) qParts.push(`mediatype:${mediatype}`);
    if (subject) qParts.push(`subject:(${subject})`);
    const params = new URLSearchParams({
      q: qParts.join(" AND "),
      rows: String(Math.min(limit, 25)),
      page: String(page),
      output: "json",
    });
    for (const field of ["identifier", "title", "description", "creator", "date", "year", "downloads", "subject", "language"]) {
      params.append("fl[]", field);
    }
    params.append("sort[]", "downloads desc");

    const url = `${ARCHIVE_SEARCH}?${params.toString()}`;
    const res = await cachedProviderCall(
      context,
      { providerId: "internet-archive", cacheKey: url, ttlSec: 21600 },
      () => fetchJsonSafe(url, { timeoutMs: 9000 }),
    );
    const docs = Array.isArray(res.data?.response?.docs) ? res.data.response.docs : [];
    return {
      items: docs.map((d) => shapeArchiveDoc(d, { type, category, format })),
      cache: res.cache,
      stale: res.stale,
    };
  },

  async healthCheck() {
    const started = Date.now();
    const data = await fetchJsonSafe(`${ARCHIVE_SEARCH}?q=mediatype:movies&rows=1&output=json`, { timeoutMs: 6000, retries: 0 });
    return { ok: Array.isArray(data?.response?.docs), latencyMs: Date.now() - started };
  },
};

function shapeArchiveDoc(doc, { type, category, format }) {
  const id = doc.identifier;
  const creators = doc.creator
    ? (Array.isArray(doc.creator) ? doc.creator : [doc.creator]).map((name) => ({ name, role: "creator" }))
    : [];
  const tags = doc.subject ? (Array.isArray(doc.subject) ? doc.subject : [doc.subject]).slice(0, 8) : [];
  const desc = Array.isArray(doc.description) ? doc.description[0] : doc.description || null;
  const year = doc.year ? Number(doc.year) : doc.date ? Number(String(doc.date).slice(0, 4)) : null;

  return createRecord({
    id: `ia:${id}`,
    title: Array.isArray(doc.title) ? doc.title[0] : doc.title || id,
    description: desc,
    type,
    category,
    format,
    tags,
    language: Array.isArray(doc.language) ? doc.language[0] : doc.language || null,
    releaseDate: doc.date || null,
    releaseYear: Number.isFinite(year) ? year : null,
    popularity: doc.downloads ?? null,
    images: { thumbnail: `https://archive.org/services/img/${encodeURIComponent(id)}`, poster: `https://archive.org/services/img/${encodeURIComponent(id)}` },
    creators,
    externalIds: { internetArchive: id },
    officialWebsite: `https://archive.org/details/${encodeURIComponent(id)}`,
    source: "internet-archive",
  });
}
