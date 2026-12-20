import { cachedProviderCall, fetchJsonSafe } from "../resilience.js";
import { createRecord } from "../schema.js";

const MANGADEX = "https://api.mangadex.org";

export const mangadexAdapter = {
  id: "mangadex",
  name: "MangaDex",
  website: "https://mangadex.org",
  auth: "none",
  rateLimit: "5 requests per second per IP",
  license: "MangaDex Public API v5 (metadata)",
  limitations: "Metadata and cover art only; rate-limited to 5 req/sec.",
  supportedTypes: ["manga"],
  supportedCategories: ["asian-media"],
  operations: ["search", "details", "trending", "discover", "chapters", "images"],
  timeoutMs: 8000,
  cacheTtl: 21600,

  async search(context, { query, limit = 15, offset = 0, originalLanguage }) {
    const params = new URLSearchParams({
      title: query,
      limit: String(Math.min(limit, 25)),
      offset: String(offset),
    });
    params.append("includes[]", "cover_art");
    params.append("includes[]", "author");
    params.append("order[relevance]", "desc");
    if (originalLanguage) params.append("originalLanguage[]", originalLanguage);

    const url = `${MANGADEX}/manga?${params.toString()}`;
    const res = await cachedProviderCall(
      context,
      { providerId: "mangadex", cacheKey: url, ttlSec: 21600 },
      () => fetchJsonSafe(url, { timeoutMs: 8000 }),
    );
    const list = Array.isArray(res.data?.data) ? res.data.data : [];
    return { items: list.map(shapeManga), cache: res.cache, stale: res.stale };
  },

  async trending(context, { limit = 20, offset = 0 }) {
    const params = new URLSearchParams({
      limit: String(Math.min(limit, 25)),
      offset: String(offset),
    });
    params.append("includes[]", "cover_art");
    params.append("includes[]", "author");
    params.append("order[followedCount]", "desc");

    const url = `${MANGADEX}/manga?${params.toString()}`;
    const res = await cachedProviderCall(
      context,
      { providerId: "mangadex", cacheKey: url, ttlSec: 7200 },
      () => fetchJsonSafe(url, { timeoutMs: 8000 }),
    );
    const list = Array.isArray(res.data?.data) ? res.data.data : [];
    return { items: list.map(shapeManga), cache: res.cache, stale: res.stale };
  },

  async details(context, { id }) {
    const cleanId = String(id || "").trim();
    if (!/^[0-9a-f-]{36}$/i.test(cleanId)) return { item: null, cache: "SKIP", stale: false };

    const url = `${MANGADEX}/manga/${cleanId}?includes[]=cover_art&includes[]=author&includes[]=artist`;
    const feedUrl = `${MANGADEX}/manga/${cleanId}/feed?limit=20&translatedLanguage[]=en&order[chapter]=desc`;

    const [res, feedRes] = await Promise.all([
      cachedProviderCall(
        context,
        { providerId: "mangadex", cacheKey: url, ttlSec: 86400 },
        () => fetchJsonSafe(url, { timeoutMs: 8000 }),
      ),
      cachedProviderCall(
        context,
        { providerId: "mangadex", cacheKey: feedUrl, ttlSec: 7200 },
        () => fetchJsonSafe(feedUrl, { timeoutMs: 8000 }),
      ),
    ]);

    const manga = res.data?.data;
    if (!manga) return { item: null, cache: res.cache, stale: res.stale };
    const chapters = Array.isArray(feedRes.data?.data)
      ? feedRes.data.data.map((ch) => ({
          id: ch.id,
          chapter: ch.attributes?.chapter ?? null,
          volume: ch.attributes?.volume ?? null,
          title: ch.attributes?.title || null,
          language: ch.attributes?.translatedLanguage || null,
          pages: ch.attributes?.pages ?? null,
          publishedAt: ch.attributes?.publishAt || null,
        }))
      : [];
    return { item: shapeManga(manga, chapters), cache: res.cache, stale: res.stale };
  },

  async healthCheck() {
    const started = Date.now();
    const data = await fetchJsonSafe(`${MANGADEX}/ping`, { timeoutMs: 5000, retries: 0 });
    return { ok: data === "pong" || Boolean(data), latencyMs: Date.now() - started };
  },
};

function pickLocalized(obj) {
  if (!obj || typeof obj !== "object") return null;
  return obj.en || obj["ja-ro"] || obj.ja || obj.ko || obj.zh || Object.values(obj)[0] || null;
}

function shapeManga(m, chapters = []) {
  const attr = m.attributes || {};
  const rels = Array.isArray(m.relationships) ? m.relationships : [];
  const coverRel = rels.find((r) => r.type === "cover_art");
  const coverFile = coverRel?.attributes?.fileName;
  const coverUrl = coverFile ? `https://uploads.mangadex.org/covers/${m.id}/${coverFile}.512.jpg` : null;

  const creators = rels
    .filter((r) => r.type === "author" || r.type === "artist")
    .map((r) => ({ id: r.id, name: r.attributes?.name || null, role: r.type }))
    .filter((c) => c.name);

  const origLang = attr.originalLanguage || "ja";
  const format = origLang === "ko" ? "MANHWA" : origLang === "zh" || origLang === "zh-hk" ? "MANHUA" : "MANGA";
  const tags = Array.isArray(attr.tags) ? attr.tags.map((t) => pickLocalized(t.attributes?.name)).filter(Boolean) : [];
  const altTitles = Array.isArray(attr.altTitles) ? attr.altTitles.map(pickLocalized).filter(Boolean) : [];

  return createRecord({
    id: m.id,
    title: pickLocalized(attr.title),
    alternativeTitles: altTitles,
    description: pickLocalized(attr.description),
    type: "manga",
    category: "asian-media",
    format,
    tags,
    genres: tags.slice(0, 6),
    language: origLang,
    country: origLang === "ko" ? "KR" : origLang === "zh" ? "CN" : "JP",
    releaseYear: attr.year ?? null,
    status: attr.status || null,
    ageRating: attr.contentRating || null,
    images: { poster: coverUrl },
    creators,
    chapters,
    externalIds: {
      mangadex: m.id,
      anilist: attr.links?.al ? String(attr.links.al) : null,
      mal: attr.links?.mal ? String(attr.links.mal) : null,
    },
    officialWebsite: `https://mangadex.org/title/${m.id}`,
    source: "mangadex",
  });
}
