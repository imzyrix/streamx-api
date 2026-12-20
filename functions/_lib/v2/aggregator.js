import { cinemetaAdapter } from "./adapters/cinemeta.js";
import { tvmazeAdapter } from "./adapters/tvmaze.js";
import { anilistAdapter } from "./adapters/anilist.js";
import { wikidataAdapter } from "./adapters/wikidata.js";
import { wikipediaAdapter } from "./adapters/wikipedia.js";
import { justwatchAdapter } from "./adapters/justwatch.js";
import { musicbrainzAdapter } from "./adapters/musicbrainz.js";
import { mangadexAdapter } from "./adapters/mangadex.js";
import { openlibraryAdapter } from "./adapters/openlibrary.js";
import { gutendexAdapter } from "./adapters/gutendex.js";
import { holodexAdapter } from "./adapters/holodex.js";
import { youtubeRssAdapter } from "./adapters/youtubeRss.js";
import { iptvorgAdapter } from "./adapters/iptvorg.js";
import { radiobrowserAdapter } from "./adapters/radiobrowser.js";
import { jolpicaAdapter } from "./adapters/jolpica.js";
import { openligadbAdapter } from "./adapters/openligadb.js";
import { imdbSuggestionAdapter } from "./adapters/imdbSuggestion.js";
import { resolveCategoryFilter } from "./categories.js";
import { getProviderTelemetry } from "./resilience.js";
import { createRecord, deduplicateRecords, mergeRecords, normalizeV2Type, parseCanonicalId } from "./schema.js";

export const PROVIDERS = [
  cinemetaAdapter,
  tvmazeAdapter,
  anilistAdapter,
  wikidataAdapter,
  wikipediaAdapter,
  justwatchAdapter,
  imdbSuggestionAdapter,
  musicbrainzAdapter,
  mangadexAdapter,
  openlibraryAdapter,
  gutendexAdapter,
  holodexAdapter,
  youtubeRssAdapter,
  iptvorgAdapter,
  radiobrowserAdapter,
  jolpicaAdapter,
  openligadbAdapter,
];

export const PROVIDER_MAP = new Map(PROVIDERS.map((p) => [p.id, p]));

export function listProviderMetadata(liveChecks = {}) {
  return PROVIDERS.map((p) => {
    const telemetry = getProviderTelemetry(p.id);
    const live = liveChecks[p.id] || null;
    const status =
      p.enabled === false
        ? "disabled"
        : live
          ? live.ok
            ? "operational"
            : "degraded"
          : telemetry.circuit === "open"
            ? "degraded"
            : telemetry.lastSuccess
              ? "operational"
              : "unverified";

    return {
      id: p.id,
      name: p.name,
      website: p.website,
      enabled: p.enabled !== false,
      auth: p.auth,
      rateLimit: p.rateLimit,
      license: p.license,
      supportedTypes: p.supportedTypes,
      supportedCategories: p.supportedCategories,
      operations: p.operations,
      limitations: p.limitations,
      status,
      lastSuccessfulCheck: telemetry.lastSuccess || null,
      telemetry,
      liveCheck: live,
    };
  });
}

export async function runProviderHealthCheck(providerId) {
  const provider = PROVIDER_MAP.get(providerId);
  if (!provider) return null;
  if (provider.enabled === false) {
    return { id: provider.id, ok: false, status: "disabled", reason: provider.limitations };
  }
  if (typeof provider.healthCheck !== "function") {
    return { id: provider.id, ok: null, status: "no_health_probe", note: "No lightweight health probe; verified on demand." };
  }
  try {
    const res = await provider.healthCheck();
    return { id: provider.id, ...res, status: res.ok ? "operational" : "degraded" };
  } catch (err) {
    return {
      id: provider.id,
      ok: false,
      status: "degraded",
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

function runSafely(label, promise) {
  return promise
    .then((res) => ({ ok: true, provider: label, ...res }))
    .catch((err) => ({ ok: false, provider: label, items: [], error: err instanceof Error ? err.message : String(err) }));
}

function applyFilters(items, { region, language, genre, year }) {
  return items.filter((item) => {
    if (region && item.country && item.country.toUpperCase() !== region.toUpperCase()) return false;
    if (language && item.language && !item.language.toLowerCase().startsWith(language.toLowerCase())) return false;
    if (genre && !(item.genres || []).some((g) => g.toLowerCase().includes(genre.toLowerCase()))) return false;
    if (year && item.releaseYear && Number(item.releaseYear) !== Number(year)) return false;
    return true;
  });
}

export async function searchAll(context, params) {
  const { query, type, category, region, language, genre, limit = 20, page = 1 } = params;
  const catFilter = category ? resolveCategoryFilter(category) : null;
  const resolvedType = normalizeV2Type(type) || catFilter?.type || null;
  const skip = (Math.max(1, Number(page)) - 1) * limit;

  const tasks = [];

  if (!resolvedType || resolvedType === "movie") {
    tasks.push(runSafely("cinemeta", cinemetaAdapter.search(context, { query, type: "movie", skip, limit })));
    tasks.push(runSafely("imdb-suggestion", imdbSuggestionAdapter.search(context, { query, type: "movie", limit: 8 })));
  }
  if (!resolvedType || resolvedType === "series") {
    tasks.push(runSafely("cinemeta", cinemetaAdapter.search(context, { query, type: "series", skip, limit })));
    tasks.push(runSafely("tvmaze", tvmazeAdapter.search(context, { query, limit: 10 })));
  }
  if (!resolvedType || resolvedType === "anime") {
    tasks.push(runSafely("anilist", anilistAdapter.search(context, { query, type: "anime", format: catFilter?.format, page, limit: 12 })));
  }
  if (resolvedType === "manga") {
    tasks.push(runSafely("mangadex", mangadexAdapter.search(context, { query, limit: 12, offset: skip })));
    tasks.push(runSafely("anilist", anilistAdapter.search(context, { query, type: "manga", page, limit: 10 })));
  }
  if (resolvedType === "music") {
    tasks.push(runSafely("musicbrainz", musicbrainzAdapter.search(context, { query, limit: 12 })));
  }
  if (resolvedType === "book") {
    tasks.push(runSafely("openlibrary", openlibraryAdapter.search(context, { query, limit: 12, page })));
    tasks.push(runSafely("gutendex", gutendexAdapter.search(context, { query, limit: 10 })));
  }
  if (resolvedType === "vtuber") {
    tasks.push(runSafely("wikidata", wikidataAdapter.searchVTubers(context, { query, limit: 10 })));
  }
  if (resolvedType === "live") {
    tasks.push(runSafely("iptv-org", iptvorgAdapter.listChannels(context, { query, country: region, limit: 15, offset: skip })));
    tasks.push(runSafely("radiobrowser", radiobrowserAdapter.listStations(context, { query, country: region, limit: 15, offset: skip })));
  }
  if (resolvedType === "sports") {
    tasks.push(runSafely("jolpica", jolpicaAdapter.currentSeasonRaces(context, { limit: 15 })));
    tasks.push(runSafely("openligadb", openligadbAdapter.matches(context, { limit: 15 })));
  }
  if (resolvedType === "video" && /^UC[\w-]{20,}$/i.test(query)) {
    tasks.push(runSafely("youtube-rss", youtubeRssAdapter.channelFeed(context, query)));
  }

  const settled = await Promise.all(tasks);
  const rawItems = settled.flatMap((r) => r.items || []);
  const deduped = deduplicateRecords(rawItems);
  const filtered = applyFilters(deduped, {
    region: region || catFilter?.regions?.[0],
    language: language || catFilter?.languages?.[0],
    genre: genre || catFilter?.genres?.[0],
  });

  const providerSummary = settled.map((r) => ({
    provider: r.provider,
    ok: r.ok,
    count: (r.items || []).length,
    cache: r.cache || null,
    stale: Boolean(r.stale),
    error: r.error || null,
  }));

  return {
    items: filtered.slice(0, limit),
    total: filtered.length,
    providers: providerSummary,
  };
}

export async function trendingAll(context, { type, category, region, limit = 20, page = 1 }) {
  const catFilter = category ? resolveCategoryFilter(category) : null;
  const resolvedType = normalizeV2Type(type) || catFilter?.type || "movie";
  const skip = (Math.max(1, Number(page)) - 1) * limit;
  const tasks = [];

  if (resolvedType === "movie" || resolvedType === "series") {
    tasks.push(runSafely("cinemeta", cinemetaAdapter.trending(context, { type: resolvedType, limit, genre: catFilter?.genres?.[0], skip })));
  } else if (resolvedType === "anime") {
    tasks.push(runSafely("anilist", anilistAdapter.trending(context, { type: "anime", page, limit })));
  } else if (resolvedType === "manga") {
    tasks.push(runSafely("mangadex", mangadexAdapter.trending(context, { limit, offset: skip })));
    tasks.push(runSafely("anilist", anilistAdapter.trending(context, { type: "manga", page, limit })));
  } else if (resolvedType === "book") {
    tasks.push(runSafely("openlibrary", openlibraryAdapter.trending(context, { limit })));
    tasks.push(runSafely("gutendex", gutendexAdapter.trending(context, { limit })));
  } else if (resolvedType === "live") {
    tasks.push(runSafely("radiobrowser", radiobrowserAdapter.listStations(context, { country: region, limit, offset: skip })));
  } else if (resolvedType === "sports") {
    tasks.push(runSafely("jolpica", jolpicaAdapter.currentSeasonRaces(context, { limit })));
    tasks.push(runSafely("openligadb", openligadbAdapter.matches(context, { limit })));
  }

  const settled = await Promise.all(tasks);
  const items = deduplicateRecords(settled.flatMap((r) => r.items || [])).slice(0, limit);
  return {
    items,
    providers: settled.map((r) => ({ provider: r.provider, ok: r.ok, count: (r.items || []).length, cache: r.cache || null })),
  };
}

export async function discoverAll(context, { type, category, genre, year, country, language, sort = "popularity", limit = 20, page = 1 }) {
  const catFilter = category ? resolveCategoryFilter(category) : null;
  const resolvedType = normalizeV2Type(type) || catFilter?.type || "movie";
  const effectiveGenre = genre || catFilter?.genres?.[0] || null;
  const skip = (Math.max(1, Number(page)) - 1) * limit;

  let items = [];
  let providers = [];

  if (resolvedType === "anime" || resolvedType === "manga") {
    const sortMap = { rating: "SCORE_DESC", trending: "TRENDING_DESC", year: "START_DATE_DESC", popularity: "POPULARITY_DESC" };
    const res = await runSafely(
      "anilist",
      anilistAdapter.discover(context, {
        type: resolvedType,
        genre: effectiveGenre,
        year,
        format: catFilter?.format,
        sort: sortMap[sort] || "POPULARITY_DESC",
        page,
        limit,
      }),
    );
    items = res.items || [];
    providers = [{ provider: "anilist", ok: res.ok, count: items.length, cache: res.cache || null }];
  } else if (resolvedType === "movie" || resolvedType === "series") {
    const res = await runSafely(
      "cinemeta",
      cinemetaAdapter.trending(context, { type: resolvedType, limit: Math.min(limit * 2, 100), genre: effectiveGenre, skip }),
    );
    items = applyFilters(res.items || [], { region: country, language, year }).slice(0, limit);
    providers = [{ provider: "cinemeta", ok: res.ok, count: items.length, cache: res.cache || null }];
  } else {
    const res = await trendingAll(context, { type: resolvedType, category, region: country, limit, page });
    items = applyFilters(res.items, { region: country, language, genre: effectiveGenre, year });
    providers = res.providers;
  }

  if (sort === "rating") items.sort((a, b) => (b.rating || 0) - (a.rating || 0));
  if (sort === "year") items.sort((a, b) => (b.releaseYear || 0) - (a.releaseYear || 0));

  return { items, providers };
}

export async function getDetails(context, { type, id, origin, enrich = true }) {
  const parsed = parseCanonicalId(id);
  const resolvedType = normalizeV2Type(type) || parsed?.type || "movie";
  const rawId = parsed?.providerId || id;

  if (resolvedType === "movie" || resolvedType === "series") {
    const [cmRes, tvRes, wdRes] = await Promise.all([
      runSafely("cinemeta", cinemetaAdapter.details(context, { type: resolvedType, id: rawId, origin })),
      resolvedType === "series" ? runSafely("tvmaze", tvmazeAdapter.details(context, { id: rawId })) : Promise.resolve(null),
      enrich && /^tt\d+$/i.test(rawId) ? runSafely("wikidata", wikidataAdapter.facts(context, rawId)) : Promise.resolve(null),
    ]);

    let record = cmRes?.item || tvRes?.item || null;
    if (cmRes?.item && tvRes?.item) record = mergeRecords(cmRes.item, tvRes.item);
    if (!record) return null;

    if (wdRes?.data) {
      const facts = wdRes.data;
      const wdRecord = createRecord({
        id: rawId,
        type: resolvedType,
        runtime: facts.runtimeMinutes,
        ageRating: facts.certification,
        country: facts.countries?.[0] || null,
        language: facts.languages?.[0] || null,
        genres: facts.genres,
        studios: facts.productionCompanies,
        officialWebsite: facts.officialWebsite,
        externalIds: {
          imdb: rawId,
          tmdb: facts.externalIds?.tmdb || null,
          rottenTomatoes: facts.externalIds?.rottenTomatoes || null,
          metacritic: facts.externalIds?.metacritic || null,
        },
        extra: { budget: facts.budget, boxOffice: facts.boxOffice, partOfSeries: facts.partOfSeries },
        source: "wikidata",
      });
      record = mergeRecords(record, wdRecord);
    }

    if (enrich && record.title) {
      const wiki = await runSafely("wikipedia", wikipediaAdapter.summary(context, record.title));
      if (wiki?.data?.extract && !record.description) {
        record.description = wiki.data.extract;
        record.provenance.description = "wikipedia";
        record.sources = [...new Set([...record.sources, "wikipedia"])];
      } else if (wiki?.data) {
        record.extra = { ...(record.extra || {}), wikipedia: wiki.data };
        record.sources = [...new Set([...record.sources, "wikipedia"])];
      }
    }
    return record;
  }

  if (resolvedType === "anime") {
    const res = await anilistAdapter.details(context, { id: rawId, type: "anime" });
    return res.item || null;
  }
  if (resolvedType === "manga") {
    if (parsed?.provider === "mangadex" || /^[0-9a-f-]{36}$/i.test(rawId)) {
      const res = await mangadexAdapter.details(context, { id: rawId });
      return res.item || null;
    }
    const res = await anilistAdapter.details(context, { id: rawId, type: "manga" });
    return res.item || null;
  }
  if (resolvedType === "music") {
    const res = await musicbrainzAdapter.details(context, { id: rawId });
    return res.item || null;
  }
  if (resolvedType === "book") {
    if (/^OL\d+[WMA]$/i.test(rawId)) {
      const res = await openlibraryAdapter.details(context, { id: rawId });
      return res.item || null;
    }
    const res = await gutendexAdapter.details(context, { id: rawId });
    return res.item || null;
  }
  if (resolvedType === "sports") {
    if (/^f1:/i.test(rawId)) {
      const res = await jolpicaAdapter.details(context, { id: rawId });
      return res.item || null;
    }
    if (/^ol:/i.test(rawId)) {
      const res = await openligadbAdapter.details(context, { id: rawId });
      return res.item || null;
    }
  }
  if (resolvedType === "person") {
    const res = await wikidataAdapter.person(context, rawId);
    if (!res.data) return null;
    const p = res.data;
    return createRecord({
      id: p.wikidataId || p.imdbId || rawId,
      title: p.name,
      description: p.bio || p.description,
      type: "person",
      releaseDate: p.birthDate,
      images: { poster: p.image },
      externalIds: { imdb: p.imdbId, wikidata: p.wikidataId },
      officialWebsite: p.wikipediaUrl,
      extra: { occupations: p.occupations, deathDate: p.deathDate, social: p.social },
      source: "wikidata",
    });
  }

  return null;
}
