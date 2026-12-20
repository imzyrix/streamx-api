# Providers, Adapters & Resilience

StreamX v2 aggregates **17 provider modules** located in `functions/_lib/v2/adapters/` and registered in `functions/_lib/v2/aggregator.js`.

---

## Resilience Layer (`functions/_lib/v2/resilience.js`)

All v2 provider calls go through `cachedProviderCall(context, options, producer)` and `fetchJsonSafe` / `fetchTextSafe`:

- **Single-Flight Deduplication (`singleFlight`)**: Concurrent identical requests share a single in-flight upstream promise.
- **Two-Tier Caching + Stale Fallback**:
  - Uses an in-memory LRU (`MAX_MEMORY_ITEMS = 500`) plus Cloudflare `caches.default` (via `context.waitUntil`).
  - If an upstream fails or its circuit is open, `cachedProviderCall` serves stale cached data (`cache: "STALE"`, `stale: true`) while within `staleTtlSec`.
- **Circuit Breakers (`getCircuitState`)**: After `3` consecutive failures, a provider's circuit opens for `60_000ms`, then transitions to `half-open` to probe recovery.
- **Retries & Timeouts (`fetchWithRetry`)**: Uses `AbortController` timeouts (default `8000ms`) and retries once on `429` or `5xx` with backoff.
- **Client Rate Limiting (`checkClientRateLimit`)**: Sliding-window per-IP limit (`120` requests / `60_000ms` by default) returning `429` when exceeded.

---

## Provider Inventory

| Adapter File | Provider ID | Domains | Notes |
|---|---|---|---|
| `cinemeta.js` | `cinemeta` | `movie`, `series` | Primary movie/series catalog, details, episodes |
| `tvmaze.js` | `tvmaze` | `series` | TV shows, reality, schedules, episodes, cast |
| `anilist.js` | `anilist` | `anime`, `manga` | GraphQL search, trending, discover, details |
| `wikidata.js` | `wikidata` | `movie`, `series`, `person`, `vtuber` | SPARQL facts, credits, similar works, VTubers |
| `wikipedia.js` | `wikipedia` | multi | Plot summaries, biographies, search |
| `justwatch.js` | `justwatch` | `movie`, `series` | Country-specific streaming/rental/buy offers |
| `imdbSuggestion.js` | `imdb-suggestion` | `movie`, `series` | Keyless autocomplete search |
| `musicbrainz.js` | `musicbrainz` | `music` | Artists, release-groups, recordings (1 req/sec) |
| `mangadex.js` | `mangadex` | `manga` | Manga/manhwa/manhua, covers, chapters |
| `openlibrary.js` | `openlibrary` | `book`, `person` | Books, authors, trending, covers |
| `gutendex.js` | `gutendex` | `book` | Public-domain Project Gutenberg e-books |
| `youtubeRss.js` | `youtube-rss` | `video`, `vtuber` | Public Atom RSS feeds by `UC...` channel ID |
| `iptvorg.js` | `iptv-org` | `live` | Public TV channel directory metadata |
| `radiobrowser.js` | `radiobrowser` | `live` | Public radio station directory |
| `jolpica.js` | `jolpica` | `sports` | Formula 1 races, results, driver standings |
| `openligadb.js` | `openligadb` | `sports` | Football leagues, matches, standings |
| `espn.js` | `espn-public` | `sports` | Live/recent scoreboards for NBA basketball, cricket, tennis |
| `opendota.js` | `opendota` | `sports` | Dota 2 pro esports matches |
| `itunes.js` | `itunes` | `music`, `book`, `video` | Podcasts, audiobooks, music videos, music metadata |
| `librivox.js` | `librivox` | `book` | Public-domain audiobooks |
| `vndb.js` | `vndb` | `manga` | Visual novels (VNDB Kana v2) |
| `archive.js` | `internet-archive` | `video`, `music`, `book` | Concerts, educational videos, open-archive media |
| `holodex.js` | `holodex` | `vtuber` | **Disabled** (`enabled: false`) — requires `X-APIKEY` |

---

## How to Add a New Provider Adapter

1. Create `functions/_lib/v2/adapters/<name>.js` exporting `<name>Adapter` with:
   - Metadata: `id`, `name`, `website`, `auth: "none"`, `rateLimit`, `license`, `limitations`, `supportedTypes`, `supportedCategories`, `operations`, `timeoutMs`, `cacheTtl`.
   - Methods (`search`, `details`, `trending`, `discover`, `healthCheck`) wrapped in `cachedProviderCall` and returning records built with `createRecord(...)`.
2. Register `<name>Adapter` in `PROVIDERS` inside `functions/_lib/v2/aggregator.js`.
3. Wire it into `searchAll`, `trendingAll`, `discoverAll`, or `getDetails` in `aggregator.js` using `runSafely(...)`.
4. Add unit/mocked routing tests in `tests/v2.test.mjs` and document it in `docs/API-V2.md`.
