import { stripHtml } from "../../scrape.js";
import { cachedProviderCall, fetchJsonSafe } from "../resilience.js";
import { createRecord } from "../schema.js";

const ANILIST = "https://graphql.anilist.co";

const MEDIA_FIELDS = `
  id idMal type format status season seasonYear episodes chapters volumes duration
  averageScore popularity favourites isAdult countryOfOrigin
  title { romaji english native }
  synonyms genres
  tags { name rank isMediaSpoiler }
  description(asHtml: false)
  startDate { year month day }
  coverImage { extraLarge large color }
  bannerImage siteUrl
  studios(isMain: true) { nodes { name } }
  characters(perPage: 10, sort: ROLE) {
    edges { role node { id name { full } image { medium } } }
  }
`;

export const anilistAdapter = {
  id: "anilist",
  name: "AniList",
  website: "https://anilist.co",
  auth: "none",
  rateLimit: "90 requests per minute (public GraphQL)",
  license: "AniList public GraphQL API",
  limitations: "Covers Japanese/Asian anime, manga, and light novels; 90 req/min shared rate limit.",
  supportedTypes: ["anime", "manga"],
  supportedCategories: ["anime", "asian-media", "movies"],
  operations: ["search", "details", "trending", "discover", "credits", "images"],
  timeoutMs: 8000,
  cacheTtl: 43200,

  async search(context, { query, type = "anime", format, countryOfOrigin, page = 1, limit = 15 }) {
    const mediaType = type === "manga" ? "MANGA" : "ANIME";
    const gql = `query($q:String,$t:MediaType,$f:MediaFormat,$c:CountryCode,$p:Int,$pp:Int){Page(page:$p,perPage:$pp){media(search:$q,type:$t,format:$f,countryOfOrigin:$c,sort:SEARCH_MATCH){${MEDIA_FIELDS}}}}`;
    const variables = { q: query, t: mediaType, p: page, pp: limit };
    if (format) variables.f = format;
    if (countryOfOrigin) variables.c = countryOfOrigin;
    const key = `anilist:search:${mediaType}:${format || "any"}:${countryOfOrigin || "any"}:${page}:${limit}:${query.toLowerCase()}`;
    const res = await cachedProviderCall(
      context,
      { providerId: "anilist", cacheKey: key, ttlSec: 21600 },
      () => queryAniList(gql, variables),
    );
    const list = Array.isArray(res.data?.Page?.media) ? res.data.Page.media : [];
    return { items: list.map((m) => shapeMedia(m, type === "manga" ? "manga" : "anime")), cache: res.cache, stale: res.stale };
  },

  async trending(context, { type = "anime", page = 1, limit = 20 }) {
    const mediaType = type === "manga" ? "MANGA" : "ANIME";
    const gql = `query($t:MediaType,$p:Int,$pp:Int){Page(page:$p,perPage:$pp){media(type:$t,sort:TRENDING_DESC){${MEDIA_FIELDS}}}}`;
    const key = `anilist:trending:${mediaType}:${page}:${limit}`;
    const res = await cachedProviderCall(
      context,
      { providerId: "anilist", cacheKey: key, ttlSec: 7200 },
      () => queryAniList(gql, { t: mediaType, p: page, pp: limit }),
    );
    const list = Array.isArray(res.data?.Page?.media) ? res.data.Page.media : [];
    return { items: list.map((m) => shapeMedia(m, type === "manga" ? "manga" : "anime")), cache: res.cache, stale: res.stale };
  },

  async discover(context, { type = "anime", genre, year, format, countryOfOrigin, sort = "POPULARITY_DESC", page = 1, limit = 20 }) {
    const mediaType = type === "manga" ? "MANGA" : "ANIME";
    const gql = `query($t:MediaType,$g:String,$y:Int,$f:MediaFormat,$c:CountryCode,$s:[MediaSort],$p:Int,$pp:Int){Page(page:$p,perPage:$pp){media(type:$t,genre:$g,seasonYear:$y,format:$f,countryOfOrigin:$c,sort:$s){${MEDIA_FIELDS}}}}`;
    const variables = { t: mediaType, s: [sort], p: page, pp: limit };
    if (genre) variables.g = genre;
    if (year) variables.y = Number(year);
    if (format) variables.f = format;
    if (countryOfOrigin) variables.c = countryOfOrigin;
    const key = `anilist:discover:${JSON.stringify(variables)}`;
    const res = await cachedProviderCall(
      context,
      { providerId: "anilist", cacheKey: key, ttlSec: 14400 },
      () => queryAniList(gql, variables),
    );
    const list = Array.isArray(res.data?.Page?.media) ? res.data.Page.media : [];
    return { items: list.map((m) => shapeMedia(m, type === "manga" ? "manga" : "anime")), cache: res.cache, stale: res.stale };
  },

  async details(context, { id, type = "anime" }) {
    const numId = Number(id);
    if (!Number.isFinite(numId) || numId <= 0) return { item: null, cache: "SKIP", stale: false };
    const mediaType = type === "manga" ? "MANGA" : "ANIME";
    const gql = `query($id:Int,$t:MediaType){Media(id:$id,type:$t){${MEDIA_FIELDS}}}`;
    const key = `anilist:detail:${mediaType}:${numId}`;
    const res = await cachedProviderCall(
      context,
      { providerId: "anilist", cacheKey: key, ttlSec: 86400 },
      () => queryAniList(gql, { id: numId, t: mediaType }),
    );
    const media = res.data?.Media;
    if (!media) return { item: null, cache: res.cache, stale: res.stale };
    return { item: shapeMedia(media, mediaType === "MANGA" ? "manga" : "anime"), cache: res.cache, stale: res.stale };
  },

  async healthCheck() {
    const started = Date.now();
    const data = await queryAniList("query{SiteStatistics{anime{nodes{count}}}}", {}, 5000);
    return { ok: Boolean(data), latencyMs: Date.now() - started };
  },
};

async function queryAniList(query, variables, timeoutMs = 8000) {
  const payload = await fetchJsonSafe(ANILIST, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ query, variables }),
    timeoutMs,
  });
  return payload?.data || null;
}

function formatDate(d) {
  if (!d || !d.year) return null;
  const mm = d.month ? String(d.month).padStart(2, "0") : "01";
  const dd = d.day ? String(d.day).padStart(2, "0") : "01";
  return `${d.year}-${mm}-${dd}`;
}

function shapeMedia(m, type) {
  const title = m.title?.english || m.title?.romaji || m.title?.native || null;
  const alt = [m.title?.romaji, m.title?.english, m.title?.native, ...(m.synonyms || [])].filter(Boolean);
  const characters = Array.isArray(m.characters?.edges)
    ? m.characters.edges.map((e) => ({
        name: e.node?.name?.full || null,
        role: e.role ? e.role.toLowerCase() : "character",
        image: e.node?.image?.medium || null,
      }))
    : [];

  return createRecord({
    id: String(m.id),
    title,
    originalTitle: m.title?.native || m.title?.romaji || null,
    alternativeTitles: alt,
    description: stripHtml(m.description),
    type,
    category: type === "manga" ? "asian-media" : "anime",
    format: m.format || null,
    genres: Array.isArray(m.genres) ? m.genres : [],
    tags: Array.isArray(m.tags) ? m.tags.filter((t) => !t.isMediaSpoiler).slice(0, 12).map((t) => t.name) : [],
    country: m.countryOfOrigin || "JP",
    language: m.countryOfOrigin === "KR" ? "ko" : m.countryOfOrigin === "CN" ? "zh" : "ja",
    releaseDate: formatDate(m.startDate),
    releaseYear: m.seasonYear || m.startDate?.year || null,
    status: m.status || null,
    runtime: m.duration ?? null,
    ageRating: m.isAdult ? "18+" : null,
    popularity: m.popularity ?? null,
    rating: m.averageScore != null ? Number((m.averageScore / 10).toFixed(1)) : null,
    votes: m.favourites ?? null,
    images: {
      poster: m.coverImage?.extraLarge || m.coverImage?.large || null,
      backdrop: m.bannerImage || null,
    },
    cast: characters,
    studios: Array.isArray(m.studios?.nodes) ? m.studios.nodes.map((s) => s.name).filter(Boolean) : [],
    externalIds: {
      anilist: String(m.id),
      mal: m.idMal != null ? String(m.idMal) : null,
    },
    officialWebsite: m.siteUrl || null,
    extra: {
      episodesCount: m.episodes ?? null,
      chaptersCount: m.chapters ?? null,
      volumesCount: m.volumes ?? null,
    },
    source: "anilist",
  });
}
