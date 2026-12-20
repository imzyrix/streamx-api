import test from "node:test";
import assert from "node:assert/strict";
import { handle } from "../server/app.js";
import { findCategory, listCategories, resolveCategoryFilter } from "../functions/_lib/v2/categories.js";
import {
  buildCanonicalId,
  canMergeRecords,
  createRecord,
  deduplicateRecords,
  mergeRecords,
  normalizeV2Type,
  parseCanonicalId,
} from "../functions/_lib/v2/schema.js";
import {
  cachedProviderCall,
  checkClientRateLimit,
  getCircuitState,
  resetResilienceState,
  singleFlight,
} from "../functions/_lib/v2/resilience.js";

test("categories taxonomy covers all entertainment domains and subcategories", () => {
  const cats = listCategories();
  assert.ok(cats.length >= 15);
  const ids = new Set(cats.map((c) => c.id));
  for (const expected of [
    "movies",
    "tv-series",
    "animation-cartoons",
    "anime",
    "documentaries",
    "online-video",
    "live-entertainment",
    "kids-family",
    "other-entertainment",
    "music",
    "books-literature",
    "asian-media",
    "vtubers-creators",
    "sports",
    "live-channels-radio",
  ]) {
    assert.ok(ids.has(expected), `missing category ${expected}`);
  }

  const kdrama = resolveCategoryFilter("k-dramas");
  assert.equal(kdrama.type, "series");
  assert.deepEqual(kdrama.regions, ["KR"]);
  assert.deepEqual(kdrama.languages, ["ko"]);

  const ova = resolveCategoryFilter("ova");
  assert.equal(ova.type, "anime");
  assert.equal(ova.format, "OVA");

  assert.equal(findCategory("nonexistent"), null);
});

test("schema normalizes types, builds canonical IDs, and never merges unrelated titles by name", () => {
  assert.equal(normalizeV2Type("TVShow"), "series");
  assert.equal(normalizeV2Type("films"), "movie");
  assert.equal(buildCanonicalId("movie", "cinemeta", "tt0133093"), "sx:movie:imdb:tt0133093");

  const parsed = parseCanonicalId("sx:anime:anilist:21");
  assert.equal(parsed.type, "anime");
  assert.equal(parsed.provider, "anilist");
  assert.equal(parsed.providerId, "21");

  const a = createRecord({ id: "1", title: "Dune", type: "movie", externalIds: { imdb: "tt0087182" }, source: "cinemeta" });
  const b = createRecord({ id: "2", title: "Dune", type: "movie", externalIds: { imdb: "tt1160419" }, source: "imdb-suggestion" });
  assert.equal(canMergeRecords(a, b), false);
  assert.equal(deduplicateRecords([a, b]).length, 2);

  const c1 = createRecord({ id: "tt0133093", title: "The Matrix", type: "movie", externalIds: { imdb: "tt0133093" }, source: "cinemeta" });
  const c2 = createRecord({ id: "tt0133093", title: "The Matrix", type: "movie", description: "Neo discovers reality.", externalIds: { imdb: "tt0133093", tmdb: "603" }, source: "wikidata" });
  assert.equal(canMergeRecords(c1, c2), true);
  const merged = mergeRecords(c1, c2);
  assert.equal(merged.description, "Neo discovers reality.");
  assert.equal(merged.provenance.description, "wikidata");
  assert.deepEqual(merged.sources.sort(), ["cinemeta", "wikidata"]);
});

test("resilience: singleFlight deduplicates concurrent calls, circuit breaker opens & serves stale cache", async () => {
  resetResilienceState();
  let calls = 0;
  const [r1, r2] = await Promise.all([
    singleFlight("sf-key", async () => {
      calls += 1;
      await new Promise((r) => setTimeout(r, 15));
      return { ok: true };
    }),
    singleFlight("sf-key", async () => {
      calls += 1;
      return { ok: true };
    }),
  ]);
  assert.equal(calls, 1);
  assert.deepEqual(r1, { ok: true });
  assert.deepEqual(r2, { ok: true });

  const ctx = { waitUntil: () => {} };
  const seeded = await cachedProviderCall(ctx, { providerId: "test-prov", cacheKey: "k1", ttlSec: 0, staleTtlSec: 60 }, async () => ({ v: 1 }));
  assert.equal(seeded.cache, "MISS");
  assert.deepEqual(seeded.data, { v: 1 });

  await new Promise((r) => setTimeout(r, 5));
  const staleRes = await cachedProviderCall(
    ctx,
    { providerId: "test-prov", cacheKey: "k1", ttlSec: 1, staleTtlSec: 60 },
    async () => {
      throw new Error("upstream down");
    },
  );
  assert.equal(staleRes.cache, "STALE");
  assert.equal(staleRes.stale, true);
  assert.deepEqual(staleRes.data, { v: 1 });

  for (let i = 0; i < 3; i += 1) {
    await cachedProviderCall(ctx, { providerId: "cb-prov", cacheKey: `cb-${i}`, ttlSec: 10 }, async () => {
      throw new Error("boom");
    });
  }
  assert.equal(getCircuitState("cb-prov").status, "open");
});

test("rate limiter enforces sliding window per client IP", () => {
  resetResilienceState();
  const req = new Request("https://api.streamx.qzz.io/v2/search?q=test", {
    headers: { "cf-connecting-ip": "203.0.113.9" },
  });
  assert.equal(checkClientRateLimit(req, 2, 60_000).allowed, true);
  assert.equal(checkClientRateLimit(req, 2, 60_000).allowed, true);
  assert.equal(checkClientRateLimit(req, 2, 60_000).allowed, false);
});

test("v1 and v2 HTTP routing works end-to-end with mocked upstreams and provider failure isolation", async () => {
  resetResilienceState();
  const originalFetch = globalThis.fetch;

  globalThis.fetch = async (url) => {
    const u = String(url);
    if (u.includes("v3-cinemeta.strem.io/catalog/movie/top/search=Interstellar")) {
      return new Response(
        JSON.stringify({
          metas: [{ id: "tt0816692", imdb_id: "tt0816692", name: "Interstellar", releaseInfo: "2014", genres: ["Sci-Fi"] }],
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    }
    if (u.includes("v3-cinemeta.strem.io/meta/series/tt0903747.json")) {
      return new Response(
        JSON.stringify({
          meta: {
            id: "tt0903747",
            imdb_id: "tt0903747",
            name: "Breaking Bad",
            year: "2008",
            genres: ["Crime", "Drama"],
            videos: [{ id: "tt0959621", season: 1, number: 1, title: "Pilot" }],
          },
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    }
    if (u.includes("api.tvmaze.com/lookup/shows")) {
      // Simulate TVmaze outage to verify fail-soft isolation
      return new Response("Service Unavailable", { status: 503 });
    }
    if (u.includes("graphql.anilist.co")) {
      return new Response(
        JSON.stringify({
          data: {
            Page: {
              media: [
                {
                  id: 21,
                  idMal: 21,
                  type: "ANIME",
                  format: "TV",
                  status: "RELEASING",
                  seasonYear: 1999,
                  averageScore: 88,
                  popularity: 500000,
                  countryOfOrigin: "JP",
                  title: { romaji: "ONE PIECE", english: "One Piece", native: "ワンピース" },
                  genres: ["Action", "Adventure"],
                  tags: [],
                  coverImage: { extraLarge: "https://img.example/onepiece.jpg" },
                },
              ],
            },
          },
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    }
    if (u.includes("iptv-org.github.io/api/channels.json")) {
      return new Response(
        JSON.stringify([{ id: "NASA.us", name: "NASA TV", country: "US", categories: ["science"], logo: "https://img.example/nasa.png" }]),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    }
    if (u.includes("radio-browser.info")) {
      return new Response(
        JSON.stringify([{ stationuuid: "uuid-1", name: "BBC World Service", countrycode: "GB", tags: "news", url_resolved: "https://stream.example/bbc" }]),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    }
    if (u.includes("api.jolpi.ca")) {
      return new Response(
        JSON.stringify({
          MRData: {
            RaceTable: {
              Races: [{ season: "2024", round: "1", raceName: "Bahrain Grand Prix", date: "2024-03-02", Circuit: { circuitName: "Bahrain International Circuit", Location: { country: "Bahrain" } } }],
            },
          },
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    }
    if (u.includes("gutendex.com/books/1342/")) {
      return new Response(
        JSON.stringify({ id: 1342, title: "Pride and Prejudice", authors: [{ name: "Austen, Jane" }], languages: ["en"], subjects: ["Fiction"], download_count: 50000 }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    }
    if (u.includes("api.tvmaze.com/search/shows?q=Crash")) {
      return new Response(
        JSON.stringify([
          { score: 0.9, show: { id: 101, name: "Crash Landing on You", language: "Korean", genres: ["Drama", "Romance"], network: { name: "tvN", country: { code: "KR" } } } },
          { score: 0.8, show: { id: 102, name: "Crash Course", language: "English", genres: ["Comedy"], network: { name: "NBC", country: { code: "US" } } } },
        ]),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    }
    if (u.includes("itunes.apple.com/search") && u.includes("media=podcast")) {
      return new Response(
        JSON.stringify({ results: [{ trackId: 9001, trackName: "Lex Fridman Podcast", artistName: "Lex Fridman", primaryGenreName: "Technology", country: "USA" }] }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    }
    if (u.includes("itunes.apple.com/search") && u.includes("media=audiobook")) {
      return new Response(
        JSON.stringify({ results: [{ collectionId: 8001, collectionName: "Dune (Audiobook)", artistName: "Frank Herbert", primaryGenreName: "Sci-Fi" }] }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    }
    if (u.includes("librivox.org/api/feed/audiobooks")) {
      return new Response(
        JSON.stringify({ books: [{ id: "52", title: "The Art of War", authors: [{ first_name: "Sun", last_name: "Tzu" }], language: "English", totaltimesecs: 3600 }] }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    }
    if (u.includes("api.vndb.org/kana/vn")) {
      return new Response(
        JSON.stringify({ results: [{ id: "v17", title: "Steins;Gate", alttitle: "STEINS;GATE", languages: ["ja"], released: "2009-10-15", rating: 91, votecount: 35000 }] }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    }
    if (u.includes("musicbrainz.org/ws/2/event")) {
      return new Response(
        JSON.stringify({ events: [{ id: "51551065-24c7-4d9f-85fa-7a3aafe53f57", name: "Glastonbury Festival", type: "Festival", "life-span": { begin: "2024-06-26" } }] }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    }
    if (u.includes("site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard")) {
      return new Response(
        JSON.stringify({ events: [{ id: "401", name: "Lakers at Celtics", date: "2025-01-15T00:00Z", status: { type: { description: "Scheduled" } } }] }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    }
    if (u.includes("api.opendota.com/api/proMatches")) {
      return new Response(
        JSON.stringify([{ match_id: 777, radiant_name: "Team Spirit", dire_name: "Gaimin Gladiators", league_name: "DreamLeague", start_time: 1700000000, duration: 2400 }]),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    }
    return new Response(JSON.stringify({}), { status: 404 });
  };

  try {
    // v1 health preserved
    const v1Health = await handle(new Request("https://api.streamx.qzz.io/health"));
    assert.equal(v1Health.status, 200);
    const v1Json = await v1Health.json();
    assert.equal(v1Json.ok, true);
    assert.equal(v1Json.requiresApiKey, false);

    // v2 health & categories & providers
    const v2Health = await handle(new Request("https://api.streamx.qzz.io/v2/health"));
    assert.equal(v2Health.status, 200);
    const catsRes = await handle(new Request("https://api.streamx.qzz.io/v2/categories"));
    assert.equal(catsRes.status, 200);
    const provRes = await handle(new Request("https://api.streamx.qzz.io/v2/providers"));
    const provJson = await provRes.json();
    assert.equal(provJson.ok, true);
    assert.equal(provJson.providers.find((p) => p.id === "holodex").enabled, false);

    // v2 search movie
    const searchMovie = await handle(new Request("https://api.streamx.qzz.io/v2/search?q=Interstellar&type=movie"));
    const smJson = await searchMovie.json();
    assert.equal(searchMovie.status, 200);
    assert.equal(smJson.results[0].title, "Interstellar");
    assert.equal(smJson.results[0].id, "sx:movie:imdb:tt0816692");

    // v2 search anime
    const searchAnime = await handle(new Request("https://api.streamx.qzz.io/v2/search?q=One%20Piece&type=anime"));
    const saJson = await searchAnime.json();
    assert.equal(saJson.results[0].title, "One Piece");
    assert.equal(saJson.results[0].externalIds.anilist, "21");

    // v2 series details + episodes even when TVmaze returns 503
    const epRes = await handle(new Request("https://api.streamx.qzz.io/v2/series/tt0903747/episodes?season=1"));
    const epJson = await epRes.json();
    assert.equal(epRes.status, 200);
    assert.equal(epJson.episodes.length, 1);
    assert.equal(epJson.episodes[0].title, "Pilot");

    // v2 live channels & radio
    const chRes = await handle(new Request("https://api.streamx.qzz.io/v2/live/channels?q=NASA"));
    assert.equal((await chRes.json()).results[0].title, "NASA TV");

    const radRes = await handle(new Request("https://api.streamx.qzz.io/v2/live/radio?q=BBC"));
    assert.equal((await radRes.json()).results[0].title, "BBC World Service");

    // v2 sports & books
    const f1Res = await handle(new Request("https://api.streamx.qzz.io/v2/sports/f1:2024:1"));
    assert.equal((await f1Res.json()).data.title, "Bahrain Grand Prix");

    const bookRes = await handle(new Request("https://api.streamx.qzz.io/v2/book/1342"));
    assert.equal((await bookRes.json()).data.title, "Pride and Prejudice");

    // Strict category filtering: k-dramas must exclude US English show
    const kdramaRes = await handle(new Request("https://api.streamx.qzz.io/v2/search?q=Crash&category=k-dramas"));
    const kdramaJson = await kdramaRes.json();
    assert.equal(kdramaJson.results.length, 1);
    assert.equal(kdramaJson.results[0].title, "Crash Landing on You");
    assert.equal(kdramaJson.results[0].country, "KR");

    // Podcasts, Audiobooks, Visual Novels, Concerts, Basketball, Esports
    const podRes = await handle(new Request("https://api.streamx.qzz.io/v2/search?q=Lex&category=video-podcasts"));
    assert.equal((await podRes.json()).results[0].title, "Lex Fridman Podcast");

    const abRes = await handle(new Request("https://api.streamx.qzz.io/v2/search?q=Art&category=audiobooks"));
    const abJson = await abRes.json();
    assert.ok(abJson.results.some((r) => r.format === "audiobook"));

    const vnRes = await handle(new Request("https://api.streamx.qzz.io/v2/search?q=Steins&category=visual-novels"));
    const vnJson = await vnRes.json();
    assert.equal(vnJson.results[0].title, "Steins;Gate");
    assert.equal(vnJson.results[0].format, "VISUAL_NOVEL");

    const concertRes = await handle(new Request("https://api.streamx.qzz.io/v2/search?q=Glastonbury&category=music-festivals"));
    assert.equal((await concertRes.json()).results[0].title, "Glastonbury Festival");

    const nbaRes = await handle(new Request("https://api.streamx.qzz.io/v2/trending?category=basketball"));
    assert.equal((await nbaRes.json()).results[0].title, "Lakers at Celtics");

    const dotaRes = await handle(new Request("https://api.streamx.qzz.io/v2/trending?category=esports"));
    assert.equal((await dotaRes.json()).results[0].title, "Team Spirit vs Gaimin Gladiators");
  } finally {
    globalThis.fetch = originalFetch;
  }
});
