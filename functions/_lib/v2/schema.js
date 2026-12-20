export const SUPPORTED_TYPES = [
  "movie",
  "series",
  "anime",
  "music",
  "book",
  "manga",
  "vtuber",
  "video",
  "sports",
  "live",
  "person",
];

export function normalizeV2Type(value) {
  const raw = String(value || "").trim().toLowerCase();
  if (!raw) return null;
  const aliases = {
    movie: "movie",
    movies: "movie",
    film: "movie",
    films: "movie",
    series: "series",
    serie: "series",
    tv: "series",
    show: "series",
    shows: "series",
    tvshow: "series",
    tvshows: "series",
    anime: "anime",
    music: "music",
    artist: "music",
    album: "music",
    track: "music",
    book: "book",
    books: "book",
    ebook: "book",
    literature: "book",
    manga: "manga",
    manhwa: "manga",
    manhua: "manga",
    webtoon: "manga",
    lightnovel: "manga",
    vtuber: "vtuber",
    creator: "vtuber",
    video: "video",
    youtube: "video",
    sports: "sports",
    sport: "sports",
    f1: "sports",
    football: "sports",
    live: "live",
    channel: "live",
    radio: "live",
    person: "person",
    people: "person",
    author: "person",
  };
  return aliases[raw] || raw;
}

export function buildCanonicalId(type, provider, providerId) {
  const cleanType = normalizeV2Type(type) || "item";
  const cleanProvider = String(provider || "streamx").toLowerCase();
  const cleanId = String(providerId || "").trim();
  if (!cleanId) return null;
  if (/^sx:/i.test(cleanId)) return cleanId;
  if (/^tt\d+$/i.test(cleanId) && (cleanType === "movie" || cleanType === "series")) {
    return `sx:${cleanType}:imdb:${cleanId}`;
  }
  return `sx:${cleanType}:${cleanProvider}:${cleanId}`;
}

export function parseCanonicalId(rawId) {
  const id = String(rawId || "").trim();
  if (!id) return null;
  if (/^sx:/i.test(id)) {
    const parts = id.split(":");
    if (parts.length >= 4) {
      return {
        canonical: id,
        type: parts[1],
        provider: parts[2],
        providerId: parts.slice(3).join(":"),
      };
    }
  }
  if (/^tt\d+$/i.test(id)) return { canonical: null, type: null, provider: "imdb", providerId: id };
  if (/^nm\d+$/i.test(id)) return { canonical: null, type: "person", provider: "imdb", providerId: id };
  if (/^Q\d+$/i.test(id)) return { canonical: null, type: null, provider: "wikidata", providerId: id };
  if (/^OL\d+[WMA]$/i.test(id)) return { canonical: null, type: "book", provider: "openlibrary", providerId: id };
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    return { canonical: null, type: null, provider: "uuid", providerId: id };
  }
  return { canonical: null, type: null, provider: null, providerId: id };
}

function uniqueStrings(list) {
  const seen = new Set();
  const out = [];
  for (const item of list || []) {
    const value = String(item || "").trim();
    if (!value) continue;
    const key = value.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(value);
  }
  return out;
}

export function createRecord(input = {}) {
  const source = input.source || "unknown";
  const type = normalizeV2Type(input.type) || "movie";
  const externalIds = { ...(input.externalIds || {}) };
  const rawId = input.id != null ? String(input.id) : null;
  const canonicalId =
    input.canonicalId ||
    (externalIds.imdb && (type === "movie" || type === "series")
      ? `sx:${type}:imdb:${externalIds.imdb}`
      : buildCanonicalId(type, source, rawId));

  const record = {
    id: canonicalId || rawId,
    providerId: rawId,
    title: input.title ?? null,
    originalTitle: input.originalTitle ?? null,
    alternativeTitles: uniqueStrings(input.alternativeTitles),
    description: input.description ?? null,
    type,
    category: input.category ?? null,
    format: input.format ?? null,
    genres: uniqueStrings(input.genres),
    tags: uniqueStrings(input.tags),
    language: input.language ?? null,
    country: input.country ?? null,
    releaseDate: input.releaseDate ?? null,
    releaseYear: input.releaseYear != null && Number.isFinite(Number(input.releaseYear))
      ? Number(input.releaseYear)
      : null,
    status: input.status ?? null,
    runtime: input.runtime != null && Number.isFinite(Number(input.runtime))
      ? Number(input.runtime)
      : null,
    ageRating: input.ageRating ?? null,
    popularity: input.popularity != null && Number.isFinite(Number(input.popularity))
      ? Number(input.popularity)
      : null,
    rating: input.rating != null && Number.isFinite(Number(input.rating))
      ? Number(input.rating)
      : null,
    votes: input.votes != null && Number.isFinite(Number(input.votes))
      ? Number(input.votes)
      : null,
    images: {
      poster: input.images?.poster ?? null,
      backdrop: input.images?.backdrop ?? null,
      logo: input.images?.logo ?? null,
      thumbnail: input.images?.thumbnail ?? null,
      manifest: input.images?.manifest ?? null,
    },
    cast: Array.isArray(input.cast) ? input.cast : [],
    crew: Array.isArray(input.crew) ? input.crew : [],
    creators: Array.isArray(input.creators) ? input.creators : [],
    studios: uniqueStrings(input.studios),
    publishers: uniqueStrings(input.publishers),
    episodes: Array.isArray(input.episodes) ? input.episodes : [],
    seasons: Array.isArray(input.seasons) ? input.seasons : [],
    tracks: Array.isArray(input.tracks) ? input.tracks : [],
    chapters: Array.isArray(input.chapters) ? input.chapters : [],
    availability: input.availability ?? null,
    externalIds,
    officialWebsite: input.officialWebsite ?? null,
    source,
    sources: uniqueStrings(input.sources || [source]),
    provenance: input.provenance || buildProvenance(input, source),
    lastUpdated: input.lastUpdated || new Date().toISOString(),
  };

  if (input.extra && typeof input.extra === "object") {
    record.extra = input.extra;
  }
  return record;
}

function buildProvenance(input, source) {
  const tracked = [
    "title",
    "originalTitle",
    "description",
    "releaseDate",
    "releaseYear",
    "runtime",
    "rating",
    "votes",
    "popularity",
    "genres",
    "tags",
    "images",
    "cast",
    "crew",
    "episodes",
    "tracks",
    "chapters",
    "availability",
    "officialWebsite",
  ];
  const provenance = {};
  for (const field of tracked) {
    const val = input[field];
    const hasValue = Array.isArray(val)
      ? val.length > 0
      : val && typeof val === "object"
        ? Object.values(val).some(Boolean)
        : val != null && val !== "";
    if (hasValue) provenance[field] = source;
  }
  return provenance;
}

export function canMergeRecords(a, b) {
  if (!a || !b) return false;
  if (a.type !== b.type) return false;

  const idKeys = ["imdb", "anilist", "mal", "tvmaze", "tmdb", "musicbrainz", "mangadex", "openlibrary", "wikidata"];
  for (const key of idKeys) {
    if (a.externalIds?.[key] && b.externalIds?.[key] && String(a.externalIds[key]) === String(b.externalIds[key])) {
      return true;
    }
  }
  if (a.id && b.id && a.id === b.id) return true;
  return false;
}

export function mergeRecords(primary, secondary) {
  if (!primary) return secondary;
  if (!secondary) return primary;

  const merged = {
    ...primary,
    images: { ...primary.images },
    externalIds: { ...primary.externalIds, ...secondary.externalIds },
    provenance: { ...primary.provenance },
    sources: uniqueStrings([...(primary.sources || []), ...(secondary.sources || []), secondary.source]),
  };

  const scalarFields = [
    "title",
    "originalTitle",
    "description",
    "category",
    "format",
    "language",
    "country",
    "releaseDate",
    "releaseYear",
    "status",
    "runtime",
    "ageRating",
    "popularity",
    "rating",
    "votes",
    "officialWebsite",
    "availability",
  ];

  for (const field of scalarFields) {
    if ((merged[field] == null || merged[field] === "") && secondary[field] != null && secondary[field] !== "") {
      merged[field] = secondary[field];
      merged.provenance[field] = secondary.provenance?.[field] || secondary.source;
    }
  }

  const listFields = ["alternativeTitles", "genres", "tags", "studios", "publishers"];
  for (const field of listFields) {
    merged[field] = uniqueStrings([...(primary[field] || []), ...(secondary[field] || [])]);
  }

  const arrayFields = ["cast", "crew", "creators", "episodes", "seasons", "tracks", "chapters"];
  for (const field of arrayFields) {
    if ((!merged[field] || merged[field].length === 0) && Array.isArray(secondary[field]) && secondary[field].length > 0) {
      merged[field] = secondary[field];
      merged.provenance[field] = secondary.provenance?.[field] || secondary.source;
    }
  }

  for (const imgKey of ["poster", "backdrop", "logo", "thumbnail", "manifest"]) {
    if (!merged.images[imgKey] && secondary.images?.[imgKey]) {
      merged.images[imgKey] = secondary.images[imgKey];
    }
  }

  if (secondary.extra) {
    merged.extra = { ...(primary.extra || {}), ...secondary.extra };
  }
  merged.lastUpdated = new Date().toISOString();
  return merged;
}

export function deduplicateRecords(records) {
  const out = [];
  for (const item of records) {
    if (!item) continue;
    const idx = out.findIndex((existing) => canMergeRecords(existing, item));
    if (idx >= 0) {
      out[idx] = mergeRecords(out[idx], item);
    } else {
      out.push(item);
    }
  }
  return out;
}
