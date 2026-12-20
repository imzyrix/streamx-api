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
import { itunesAdapter } from "./adapters/itunes.js";
import { librivoxAdapter } from "./adapters/librivox.js";
import { vndbAdapter } from "./adapters/vndb.js";
import { archiveAdapter } from "./adapters/archive.js";
import { espnAdapter } from "./adapters/espn.js";
import { opendotaAdapter } from "./adapters/opendota.js";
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
  itunesAdapter,
  mangadexAdapter,
  vndbAdapter,
  openlibraryAdapter,
  gutendexAdapter,
  librivoxAdapter,
  archiveAdapter,
  holodexAdapter,
  youtubeRssAdapter,
  iptvorgAdapter,
  radiobrowserAdapter,
  jolpicaAdapter,
  openligadbAdapter,
  espnAdapter,
  opendotaAdapter,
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

const LANG_ALIASES = {
  en: ["en", "english"],
  ko: ["ko", "korean"],
  ja: ["ja", "japanese"],
  zh: ["zh", "chinese", "mandarin"],
  tr: ["tr", "turkish"],
  hi: ["hi", "hindi"],
  ta: ["ta", "tamil"],
  te: ["te", "telugu"],
  ml: ["ml", "malayalam"],
  kn: ["kn", "kannada"],
  bn: ["bn", "bengali"],
  mr: ["mr", "marathi"],
  pa: ["pa", "punjabi"],
  fr: ["fr", "french"],
};

function matchesLanguage(itemLang, allowedLangs) {
  if (!allowedLangs.length) return true;
  if (!itemLang) return false;
  const normalized = String(itemLang).toLowerCase().trim();
  return allowedLangs.some((code) => {
    const aliases = LANG_ALIASES[code.toLowerCase()] || [code.toLowerCase()];
    return aliases.some((a) => normalized === a || normalized.startsWith(`${a}-`));
  });
}

function applyFilters(items, { regions = [], languages = [], genres = [], format = null, year = null, tags = [] }) {
  return items.filter((item) => {
    if (regions.length) {
      if (!item.country || !regions.some((r) => item.country.toUpperCase() === r.toUpperCase())) return false;
    }
    if (languages.length) {
      if (!matchesLanguage(item.language, languages)) return false;
    }
    if (genres.length) {
      const itemGenres = (item.genres || []).map((g) => g.toLowerCase());
      const itemTags = (item.tags || []).map((t) => t.toLowerCase());
      const hasGenre = genres.some((g) => {
        const needle = g.toLowerCase();
        return itemGenres.some((ig) => ig.includes(needle)) || itemTags.some((it) => it.includes(needle));
      });
      if (!hasGenre) return false;
    }
    if (format && item.format) {
      if (item.format.toLowerCase() !== format.toLowerCase()) return false;
    }
    if (tags.length && item.tags && item.tags.length && format) {
      // Format already checked above when present
    }
    if (year) {
      if (!item.releaseYear || Number(item.releaseYear) !== Number(year)) return false;
    }
    return true;
  });
}

function annotateCategory(items, catFilter) {
  if (!catFilter) return items;
  return items.map((item) => ({
    ...item,
    category: item.category || catFilter.categoryId,
    tags: [...new Set([...(item.tags || []), ...(catFilter.tags || [])])],
  }));
}

export async function searchAll(context, params) {
  const { query, type, category, region, language, genre, limit = 20, page = 1 } = params;
  const catFilter = category ? resolveCategoryFilter(category) : null;
  const explicitType = normalizeV2Type(type);
  const targetTypes = explicitType ? [explicitType] : catFilter?.types || [null];
  const hints = catFilter?.hints || {};
  const skip = (Math.max(1, Number(page)) - 1) * limit;

  const effectiveRegions = region ? [region] : catFilter?.regions || [];
  const effectiveLanguages = language ? [language] : catFilter?.languages || [];
  const effectiveGenres = genre ? [genre] : catFilter?.genres || [];

  const tasks = [];
  const seenTask = new Set();
  const addTask = (key, label, promise) => {
    if (seenTask.has(key)) return;
    seenTask.add(key);
    tasks.push(runSafely(label, promise));
  };

  for (const t of targetTypes) {
    if (!t || t === "movie") {
      addTask("cm:movie", "cinemeta", cinemetaAdapter.search(context, { query, type: "movie", skip, limit }));
      addTask("imdb:movie", "imdb-suggestion", imdbSuggestionAdapter.search(context, { query, type: "movie", limit: 8 }));
    }
    if (!t || t === "series") {
      if (!effectiveRegions.length && !effectiveLanguages.length) {
        addTask("cm:series", "cinemeta", cinemetaAdapter.search(context, { query, type: "series", skip, limit }));
      }
      addTask(
        "tvmaze:search",
        "tvmaze",
        tvmazeAdapter.search(context, {
          query,
          limit: 12,
          country: effectiveRegions[0],
          language: effectiveLanguages[0],
          genre: effectiveGenres[0],
        }),
      );
    }
    if (!t || t === "anime") {
      addTask(
        "anilist:anime",
        "anilist",
        anilistAdapter.search(context, { query, type: "anime", format: catFilter?.format, page, limit: 12 }),
      );
    }
    if (t === "manga") {
      if (hints.vndb || catFilter?.format === "VISUAL_NOVEL") {
        addTask("vndb:search", "vndb", vndbAdapter.search(context, { query, page, limit: 12 }));
      } else {
        const origLang = effectiveLanguages[0] || (catFilter?.format === "MANHWA" ? "ko" : catFilter?.format === "MANHUA" ? "zh" : undefined);
        const countryOrigin = effectiveRegions[0] || (catFilter?.format === "MANHWA" ? "KR" : catFilter?.format === "MANHUA" ? "CN" : undefined);
        addTask("mangadex:search", "mangadex", mangadexAdapter.search(context, { query, limit: 12, offset: skip, originalLanguage: origLang }));
        addTask(
          "anilist:manga",
          "anilist",
          anilistAdapter.search(context, { query, type: "manga", format: catFilter?.format, countryOfOrigin: countryOrigin, page, limit: 10 }),
        );
      }
    }
    if (t === "music") {
      if (hints.itunesMedia === "musicVideo") {
        addTask("itunes:mv", "itunes", itunesAdapter.search(context, { query, media: "musicVideo", limit: 12 }));
      } else if (hints.mbKind === "event") {
        addTask("mb:event", "musicbrainz", musicbrainzAdapter.search(context, { query, kind: "event", limit: 12 }));
        addTask("ia:concert", "internet-archive", archiveAdapter.search(context, { query, mediatype: "etree", subject: hints.archiveSubject, page, limit: 10, type: "music", category: "live-entertainment", format: "concert" }));
      } else {
        addTask("mb:search", "musicbrainz", musicbrainzAdapter.search(context, { query, kind: hints.mbKind || "all", limit: 12 }));
        addTask("itunes:music", "itunes", itunesAdapter.search(context, { query, media: "music", limit: 10 }));
      }
    }
    if (t === "book") {
      if (hints.librivox || hints.itunesMedia === "audiobook" || catFilter?.format === "audiobook") {
        addTask("librivox:search", "librivox", librivoxAdapter.search(context, { query, limit: 10, offset: skip }));
        addTask("itunes:audiobook", "itunes", itunesAdapter.search(context, { query, media: "audiobook", limit: 10 }));
      } else {
        addTask("ol:search", "openlibrary", openlibraryAdapter.search(context, { query, subject: hints.olSubject, limit: 12, page }));
        if (!hints.olSubject) {
          addTask("gutendex:search", "gutendex", gutendexAdapter.search(context, { query, limit: 10 }));
        }
      }
    }
    if (t === "vtuber") {
      addTask("wikidata:vtuber", "wikidata", wikidataAdapter.searchVTubers(context, { query, limit: 10 }));
    }
    if (t === "video") {
      if (/^UC[\w-]{20,}$/i.test(query)) {
        addTask("yt:rss", "youtube-rss", youtubeRssAdapter.channelFeed(context, query));
      }
      if (hints.itunesMedia === "podcast") {
        addTask("itunes:podcast", "itunes", itunesAdapter.search(context, { query, media: "podcast", limit: 12 }));
      }
      if (hints.wikidataCreator) {
        addTask("wikidata:creator", "wikidata", wikidataAdapter.searchCreators(context, { query, limit: 10 }));
      }
      addTask("ia:video", "internet-archive", archiveAdapter.search(context, { query, mediatype: "movies", subject: hints.archiveSubject, page, limit: 10, type: "video", category: "online-video", format: catFilter?.format || "video" }));
    }
    if (t === "live") {
      addTask("iptv:search", "iptv-org", iptvorgAdapter.listChannels(context, { query, country: effectiveRegions[0], limit: 15, offset: skip }));
      addTask("rb:search", "radiobrowser", radiobrowserAdapter.listStations(context, { query, country: effectiveRegions[0], limit: 15, offset: skip }));
    }
    if (t === "sports") {
      if (hints.espnSport) {
        addTask(`espn:${hints.espnSport}`, "espn-public", espnAdapter.scoreboard(context, { sport: hints.espnSport, limit: 15 }));
      } else if (hints.opendota || catFilter?.format === "esports") {
        addTask("opendota:pro", "opendota", opendotaAdapter.proMatches(context, { limit: 15 }));
      } else {
        addTask("jolpica:races", "jolpica", jolpicaAdapter.currentSeasonRaces(context, { limit: 15 }));
        addTask("openliga:matches", "openligadb", openligadbAdapter.matches(context, { limit: 15 }));
        addTask("espn:nba", "espn-public", espnAdapter.scoreboard(context, { sport: "basketball", limit: 8 }));
        addTask("opendota:pro", "opendota", opendotaAdapter.proMatches(context, { limit: 8 }));
      }
    }
  }

  const settled = await Promise.all(tasks);
  const rawItems = settled.flatMap((r) => r.items || []);
  const deduped = deduplicateRecords(rawItems);
  const filtered = applyFilters(deduped, {
    regions: effectiveRegions,
    languages: effectiveLanguages,
    genres: effectiveGenres,
    format: catFilter?.format || null,
  });
  const finalItems = annotateCategory(filtered, catFilter);

  const providerSummary = settled.map((r) => ({
    provider: r.provider,
    ok: r.ok,
    count: (r.items || []).length,
    cache: r.cache || null,
    stale: Boolean(r.stale),
    error: r.error || null,
  }));

  return {
    items: finalItems.slice(0, limit),
    total: finalItems.length,
    providers: providerSummary,
  };
}

export async function trendingAll(context, { type, category, region, limit = 20, page = 1 }) {
  const catFilter = category ? resolveCategoryFilter(category) : null;
  const explicitType = normalizeV2Type(type);
  const targetTypes = explicitType ? [explicitType] : catFilter?.types || ["movie"];
  const hints = catFilter?.hints || {};
  const skip = (Math.max(1, Number(page)) - 1) * limit;
  const tasks = [];

  for (const resolvedType of targetTypes) {
    if (resolvedType === "movie" || resolvedType === "series") {
      if (resolvedType === "series" && (catFilter?.languages?.length || catFilter?.regions?.length)) {
        tasks.push(
          runSafely(
            "tvmaze",
            tvmazeAdapter.discover(context, {
              page,
              limit,
              language: catFilter?.languages?.[0],
              country: region || catFilter?.regions?.[0],
              genre: catFilter?.genres?.[0],
            }),
          ),
        );
      } else {
        tasks.push(runSafely("cinemeta", cinemetaAdapter.trending(context, { type: resolvedType, limit, genre: catFilter?.genres?.[0], skip })));
      }
    } else if (resolvedType === "anime") {
      tasks.push(runSafely("anilist", anilistAdapter.trending(context, { type: "anime", page, limit })));
    } else if (resolvedType === "manga") {
      if (hints.vndb || catFilter?.format === "VISUAL_NOVEL") {
        tasks.push(runSafely("vndb", vndbAdapter.trending(context, { page, limit })));
      } else {
        tasks.push(runSafely("mangadex", mangadexAdapter.trending(context, { limit, offset: skip })));
        tasks.push(runSafely("anilist", anilistAdapter.trending(context, { type: "manga", page, limit })));
      }
    } else if (resolvedType === "book") {
      tasks.push(runSafely("openlibrary", openlibraryAdapter.trending(context, { limit })));
      tasks.push(runSafely("gutendex", gutendexAdapter.trending(context, { limit })));
    } else if (resolvedType === "live") {
      tasks.push(runSafely("radiobrowser", radiobrowserAdapter.listStations(context, { country: region, limit, offset: skip })));
    } else if (resolvedType === "sports") {
      if (hints.espnSport) {
        tasks.push(runSafely("espn-public", espnAdapter.scoreboard(context, { sport: hints.espnSport, limit })));
      } else if (hints.opendota || catFilter?.format === "esports") {
        tasks.push(runSafely("opendota", opendotaAdapter.proMatches(context, { limit })));
      } else {
        tasks.push(runSafely("jolpica", jolpicaAdapter.currentSeasonRaces(context, { limit })));
        tasks.push(runSafely("openligadb", openligadbAdapter.matches(context, { limit })));
        tasks.push(runSafely("espn-public", espnAdapter.scoreboard(context, { sport: "basketball", limit: 10 })));
        tasks.push(runSafely("opendota", opendotaAdapter.proMatches(context, { limit: 10 })));
      }
    }
  }

  const settled = await Promise.all(tasks);
  const deduped = deduplicateRecords(settled.flatMap((r) => r.items || []));
  const filtered = applyFilters(deduped, {
    regions: region ? [region] : catFilter?.regions || [],
    languages: catFilter?.languages || [],
    genres: catFilter?.genres || [],
    format: catFilter?.format || null,
  });
  const items = annotateCategory(filtered, catFilter).slice(0, limit);

  return {
    items,
    providers: settled.map((r) => ({ provider: r.provider, ok: r.ok, count: (r.items || []).length, cache: r.cache || null })),
  };
}

export async function discoverAll(context, { type, category, genre, year, country, language, sort = "popularity", limit = 20, page = 1 }) {
  const catFilter = category ? resolveCategoryFilter(category) : null;
  const resolvedType = normalizeV2Type(type) || catFilter?.type || "movie";
  const effectiveGenres = genre ? [genre] : catFilter?.genres || [];
  const effectiveRegions = country ? [country] : catFilter?.regions || [];
  const effectiveLanguages = language ? [language] : catFilter?.languages || [];
  const skip = (Math.max(1, Number(page)) - 1) * limit;

  let items = [];
  let providers = [];

  if (resolvedType === "anime" || (resolvedType === "manga" && catFilter?.format !== "VISUAL_NOVEL")) {
    const sortMap = { rating: "SCORE_DESC", trending: "TRENDING_DESC", year: "START_DATE_DESC", popularity: "POPULARITY_DESC" };
    const countryOrigin = effectiveRegions[0] || (catFilter?.format === "MANHWA" ? "KR" : catFilter?.format === "MANHUA" ? "CN" : undefined);
    const res = await runSafely(
      "anilist",
      anilistAdapter.discover(context, {
        type: resolvedType,
        genre: effectiveGenres[0],
        year,
        format: catFilter?.format,
        countryOfOrigin: countryOrigin,
        sort: sortMap[sort] || "POPULARITY_DESC",
        page,
        limit,
      }),
    );
    items = res.items || [];
    providers = [{ provider: "anilist", ok: res.ok, count: items.length, cache: res.cache || null }];
  } else if (resolvedType === "series" && (effectiveLanguages.length || effectiveRegions.length)) {
    const res = await runSafely(
      "tvmaze",
      tvmazeAdapter.discover(context, {
        page,
        limit: Math.min(limit * 2, 50),
        language: effectiveLanguages[0],
        country: effectiveRegions[0],
        genre: effectiveGenres[0],
      }),
    );
    items = applyFilters(res.items || [], {
      regions: effectiveRegions,
      languages: effectiveLanguages,
      genres: effectiveGenres,
      year,
    }).slice(0, limit);
    providers = [{ provider: "tvmaze", ok: res.ok, count: items.length, cache: res.cache || null }];
  } else if (resolvedType === "movie" || resolvedType === "series") {
    const res = await runSafely(
      "cinemeta",
      cinemetaAdapter.trending(context, { type: resolvedType, limit: Math.min(limit * 2, 100), genre: effectiveGenres[0], skip }),
    );
    items = applyFilters(res.items || [], {
      regions: effectiveRegions,
      languages: effectiveLanguages,
      genres: effectiveGenres,
      year,
    }).slice(0, limit);
    providers = [{ provider: "cinemeta", ok: res.ok, count: items.length, cache: res.cache || null }];
  } else {
    const res = await trendingAll(context, { type: resolvedType, category, region: country, limit, page });
    items = applyFilters(res.items, {
      regions: effectiveRegions,
      languages: effectiveLanguages,
      genres: effectiveGenres,
      year,
    });
    providers = res.providers;
  }

  if (sort === "rating") items.sort((a, b) => (b.rating || 0) - (a.rating || 0));
  if (sort === "year") items.sort((a, b) => (b.releaseYear || 0) - (a.releaseYear || 0));

  return { items: annotateCategory(items, catFilter), providers };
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
    if (/^v\d+$/i.test(rawId) || parsed?.provider === "vndb") {
      const res = await vndbAdapter.details(context, { id: rawId });
      return res.item || null;
    }
    if (parsed?.provider === "mangadex" || /^[0-9a-f-]{36}$/i.test(rawId)) {
      const res = await mangadexAdapter.details(context, { id: rawId });
      return res.item || null;
    }
    const res = await anilistAdapter.details(context, { id: rawId, type: "manga" });
    return res.item || null;
  }
  if (resolvedType === "music") {
    if (/^itunes:/i.test(rawId) || parsed?.provider === "itunes") {
      const res = await itunesAdapter.details(context, { id: rawId });
      return res.item || null;
    }
    const res = await musicbrainzAdapter.details(context, { id: rawId });
    return res.item || null;
  }
  if (resolvedType === "book") {
    if (/^lv:/i.test(rawId) || parsed?.provider === "librivox") {
      const res = await librivoxAdapter.details(context, { id: rawId });
      return res.item || null;
    }
    if (/^itunes:/i.test(rawId) || parsed?.provider === "itunes") {
      const res = await itunesAdapter.details(context, { id: rawId });
      return res.item || null;
    }
    if (/^OL\d+[WMA]$/i.test(rawId)) {
      const res = await openlibraryAdapter.details(context, { id: rawId });
      return res.item || null;
    }
    const res = await gutendexAdapter.details(context, { id: rawId });
    return res.item || null;
  }
  if (resolvedType === "video") {
    if (/^UC[\w-]{20,}$/i.test(rawId)) {
      const res = await youtubeRssAdapter.channelFeed(context, rawId);
      if (!res.items.length) return null;
      return createRecord({
        id: rawId,
        title: res.items[0]?.creators?.[0]?.name || rawId,
        type: "video",
        category: "online-video",
        format: "youtube-channel",
        episodes: res.items,
        externalIds: { youtubeChannel: rawId },
        officialWebsite: `https://www.youtube.com/channel/${rawId}`,
        source: "youtube-rss",
      });
    }
    if (/^itunes:/i.test(rawId) || parsed?.provider === "itunes") {
      const res = await itunesAdapter.details(context, { id: rawId });
      return res.item || null;
    }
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
