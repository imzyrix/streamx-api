import { cachedProviderCall, fetchJsonSafe } from "../resilience.js";
import { createRecord } from "../schema.js";

const VNDB_VN = "https://api.vndb.org/kana/vn";
const VN_FIELDS = "id,title,alttitle,languages,platforms,released,length_minutes,description,rating,votecount,image{url},developers{name},tags{name}";

export const vndbAdapter = {
  id: "vndb",
  name: "VNDB",
  website: "https://vndb.org",
  auth: "none",
  rateLimit: "200 requests per 5 minutes",
  license: "VNDB Public Kana API v2",
  limitations: "Visual novels only.",
  supportedTypes: ["manga"],
  supportedCategories: ["asian-media"],
  operations: ["search", "details", "trending", "discover"],
  timeoutMs: 8000,
  cacheTtl: 43200,

  async search(context, { query, page = 1, limit = 15 }) {
    const body = {
      filters: ["search", "=", query],
      fields: VN_FIELDS,
      results: Math.min(limit, 25),
      page,
    };
    const key = `vndb:search:${page}:${limit}:${query.toLowerCase()}`;
    const res = await cachedProviderCall(
      context,
      { providerId: "vndb", cacheKey: key, ttlSec: 21600 },
      () => queryVndb(body),
    );
    const list = Array.isArray(res.data?.results) ? res.data.results : [];
    return { items: list.map(shapeVn), cache: res.cache, stale: res.stale };
  },

  async trending(context, { page = 1, limit = 20 }) {
    const body = {
      filters: [],
      fields: VN_FIELDS,
      sort: "votecount",
      reverse: true,
      results: Math.min(limit, 25),
      page,
    };
    const key = `vndb:trending:${page}:${limit}`;
    const res = await cachedProviderCall(
      context,
      { providerId: "vndb", cacheKey: key, ttlSec: 14400 },
      () => queryVndb(body),
    );
    const list = Array.isArray(res.data?.results) ? res.data.results : [];
    return { items: list.map(shapeVn), cache: res.cache, stale: res.stale };
  },

  async details(context, { id }) {
    const clean = String(id || "").trim();
    if (!/^v\d+$/i.test(clean)) return { item: null, cache: "SKIP", stale: false };
    const body = { filters: ["id", "=", clean], fields: VN_FIELDS, results: 1 };
    const key = `vndb:detail:${clean}`;
    const res = await cachedProviderCall(
      context,
      { providerId: "vndb", cacheKey: key, ttlSec: 86400 },
      () => queryVndb(body),
    );
    const vn = Array.isArray(res.data?.results) ? res.data.results[0] : null;
    if (!vn) return { item: null, cache: res.cache, stale: res.stale };
    return { item: shapeVn(vn), cache: res.cache, stale: res.stale };
  },

  async healthCheck() {
    const started = Date.now();
    const data = await queryVndb({ filters: ["id", "=", "v17"], fields: "id,title", results: 1 }, 5000);
    return { ok: Array.isArray(data?.results), latencyMs: Date.now() - started };
  },
};

async function queryVndb(body, timeoutMs = 8000) {
  return fetchJsonSafe(VNDB_VN, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    timeoutMs,
  });
}

function shapeVn(vn) {
  const year = vn.released && /^\d{4}/.test(vn.released) ? Number(vn.released.slice(0, 4)) : null;
  return createRecord({
    id: vn.id,
    title: vn.title || null,
    originalTitle: vn.alttitle || null,
    description: vn.description || null,
    type: "manga",
    category: "asian-media",
    format: "VISUAL_NOVEL",
    tags: Array.isArray(vn.tags) ? vn.tags.slice(0, 10).map((t) => t.name).filter(Boolean) : ["visual-novel"],
    language: Array.isArray(vn.languages) ? vn.languages[0] : "ja",
    releaseDate: vn.released || null,
    releaseYear: year,
    runtime: vn.length_minutes ?? null,
    rating: vn.rating != null ? Number((vn.rating / 10).toFixed(1)) : null,
    votes: vn.votecount ?? null,
    images: { poster: vn.image?.url || null },
    studios: Array.isArray(vn.developers) ? vn.developers.map((d) => d.name).filter(Boolean) : [],
    externalIds: { vndb: vn.id },
    officialWebsite: `https://vndb.org/${vn.id}`,
    source: "vndb",
  });
}
