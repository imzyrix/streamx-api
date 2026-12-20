# Categories & Unified Schema

This document describes the v2 unified metadata schema (`functions/_lib/v2/schema.js`) and category taxonomy (`functions/_lib/v2/categories.js`).

---

## Unified Metadata Record (`createRecord`)

Every v2 record normalizes provider responses into a consistent shape:

- **Identifiers**: `id` (canonical StreamX ID when available), `providerId`, `externalIds` (`imdb`, `tmdb`, `tvdb`, `anilist`, `mal`, `tvmaze`, `musicbrainz`, `mangadex`, `openlibrary`, `wikidata`, etc.)
- **Core Info**: `title`, `originalTitle`, `alternativeTitles`, `description`, `type`, `category`, `format`
- **Classification**: `genres`, `tags`, `language`, `country`
- **Release & Metrics**: `releaseDate`, `releaseYear`, `status`, `runtime`, `ageRating`, `popularity`, `rating`, `votes`
- **Media & People**: `images` (`poster`, `backdrop`, `logo`, `thumbnail`, `manifest`), `cast`, `crew`, `creators`, `studios`, `publishers`
- **Domain Collections**: `episodes`, `seasons`, `tracks`, `chapters`, `availability`
- **Provenance**: `source`, `sources`, `provenance` (field-level source map), `lastUpdated`, and optional `extra`

### Canonical ID Format
- Movies/Series with IMDb ID: `sx:movie:imdb:tt0133093`, `sx:series:imdb:tt0903747`
- Other providers: `sx:<type>:<provider>:<providerId>` (e.g., `sx:anime:anilist:21`, `sx:sports:jolpica:f1:2024:1`)
- `parseCanonicalId(rawId)` accepts both canonical `sx:...` IDs and raw provider IDs (`tt...`, `nm...`, `Q...`, `OL...W/M/A`, UUIDs, `f1:...`, `ol:...`).

### Safe Deduplication (`canMergeRecords` / `mergeRecords`)
Records are **never** merged solely by title similarity. `canMergeRecords(a, b)` only returns `true` when `a.type === b.type` AND they share a verified ID (`id`, `imdb`, `anilist`, `mal`, `tvmaze`, `tmdb`, `musicbrainz`, `mangadex`, `openlibrary`, or `wikidata`).

---

## Supported Types (`SUPPORTED_TYPES`)

`movie`, `series`, `anime`, `music`, `book`, `manga`, `vtuber`, `video`, `sports`, `live`, `person`

Type aliases (e.g. `films` -> `movie`, `tvshow` -> `series`, `manhwa` -> `manga`, `f1` -> `sports`, `radio` -> `live`) are handled by `normalizeV2Type()`.

---

## Category Taxonomy (`CATEGORY_TAXONOMY`)

Subcategories are modeled using canonical types, genres, tags, regions, languages, and formats rather than inventing separate upstream types:
- Example: `k-dramas` resolves to `type: "series"`, `regions: ["KR"]`, `languages: ["ko"]`, `genres: ["Drama"]`.
- Example: `ova` resolves to `type: "anime"`, `format: "OVA"`, `regions: ["JP"]`, `languages: ["ja"]`.

To add a new subcategory, add an entry to `CATEGORY_TAXONOMY` in `functions/_lib/v2/categories.js` and verify it via `/v2/categories` and `tests/v2.test.mjs`.
