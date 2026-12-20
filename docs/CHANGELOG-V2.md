# Changelog — StreamX API v2.0.0

Summary of all changes introduced in commit `0dd0ca9` (`v2.0.0`) expanding StreamX API into a unified, keyless entertainment metadata API.

---

## Modified Files
- `package.json` — Bumped version to `2.0.0`; added `"test": "node --test tests/*.test.mjs"`.
- `server/package.json` — Bumped version to `2.0.0`.
- `functions/health.js` — Bumped `VERSION` to `2.0.0`; added `v2: "/v2/health"` to `endpoints`.
- `server/app.js` — Registered all `/v2/*` routes in `ROUTES` before generic catch-alls.
- `mcp/server.mjs` — Added `streamx_v2_search`, `streamx_v2_details`, `streamx_v2_categories`, and `streamx_v2_providers` MCP tools.
- `README.md` — Updated version reference and linked v2 documentation and OpenAPI spec.

---

## Added Files
- **Core v2 Engine (`functions/_lib/v2/`)**:
  - `categories.js`, `schema.js`, `resilience.js`, `aggregator.js`
- **Provider Adapters (`functions/_lib/v2/adapters/`)**:
  - `anilist.js`, `cinemeta.js`, `gutendex.js`, `holodex.js` (disabled stub), `imdbSuggestion.js`, `iptvorg.js`, `jolpica.js`, `justwatch.js`, `mangadex.js`, `musicbrainz.js`, `openlibrary.js`, `openligadb.js`, `radiobrowser.js`, `tvmaze.js`, `wikidata.js`, `wikipedia.js`, `youtubeRss.js`
- **v2 Route Handlers (`functions/v2/`)**:
  - `health.js`, `search.js`, `discover.js`, `trending.js`, `popular.js`
  - `categories/index.js`, `categories/[category].js`
  - `providers/index.js`, `providers/[id].js`
  - `live/channels.js`, `live/radio.js`
  - `person/[id].js`, `music/[id].js`, `book/[id].js`, `manga/[id].js`, `sports/[id].js`
  - `[type]/[id].js`, `[type]/[id]/availability.js`, `[type]/[id]/credits.js`, `[type]/[id]/episodes.js`, `[type]/[id]/images.js`, `[type]/[id]/related.js`
- **Specs, Docs & Tests**:
  - `openapi.yaml`
  - `docs/API-V2.md`
  - `tests/v2.test.mjs`
