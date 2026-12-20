# StreamX API Architecture & Developer Guide

This document explains how StreamX API (`v2.0.0`) is structured so any developer or AI agent knows **where to make changes** and **what must not be broken**.

---

## Multi-Runtime Design

StreamX API uses **zero runtime npm dependencies** (`"type": "module"`) and runs the exact same route handlers across three runtimes:

1. **Cloudflare Pages Functions (primary)**: Each file in `functions/` exports `onRequestGet(context)`. CORS and method guards (`GET`/`HEAD`/`OPTIONS`) are handled by `functions/_middleware.js`.
2. **Node.js / Docker / Railway / Render / Fly**: `server/index.js` starts a `node:http` server (default port `8788`) and delegates every request to `handle(request)` in `server/app.js`.
3. **Vercel Serverless**: `api/index.js` wraps `handle(request)` from `server/app.js`.

### Critical Routing Rule
`server/app.js` maps URL regexes in `ROUTES` to the same `functions/**` handlers.
- Whenever you add, rename, or remove a route in `functions/`, you **must** update `ROUTES` in `server/app.js` as well.
- Specific static/domain routes (e.g., `/v2/health`, `/v2/categories`, `/v2/live/channels`, `/v2/person/:id`, `/v2/music/:id`, `/v2/book/:id`, `/v2/manga/:id`, `/v2/sports/:id`) **must** appear before the generic `^/v2/([^/]+)/([^/]+)$` route in `server/app.js`.

---

## Directory Layout

```text
functions/
  _middleware.js            Global CORS + GET/HEAD/OPTIONS guard
  health.js                 v1 /health endpoint
  _lib/                     Shared v1 helpers (upstream.js, scrape.js, enrich.js, people.js, scores.js, watch.js, tvmaze.js, images.js)
  _lib/v2/                  v2 core engine:
    categories.js           15 categories + subcategories taxonomy
    schema.js               Unified metadata schema, canonical IDs, provenance, deduplication
    resilience.js           Single-flight, stale-while-revalidate cache, circuit breakers, retries, rate limiting
    aggregator.js           Multi-provider parallel fan-out, merging, and health checks
    adapters/               17 provider adapter modules (16 active + 1 documented disabled)
  v2/                       v2 route handlers (health, categories, providers, search, discover, trending, popular, live/*, person, music, book, manga, sports, [type]/[id]/*)
server/
  app.js                    Portable router mapping ROUTES -> functions/*
  index.js                  Node HTTP server
api/
  index.js                  Vercel serverless adapter
tests/
  v2.test.mjs               node:test suite for v1/v2
docs/
  API-V2.md                 v2 endpoints, categories, providers, errors, testable URLs
  ARCHITECTURE.md           This file
  PROVIDERS-AND-ADAPTERS.md Provider adapter & resilience guide
  CATEGORIES-AND-SCHEMA.md  Unified schema, canonical IDs, and category taxonomy
  CHANGELOG-V2.md           Detailed inventory of v2.0.0 changes
  TESTING-AND-DEPLOYMENT.md Verification & deployment guide
  SELF-HOST.md              Forking & self-hosting instructions
openapi.yaml                OpenAPI 3.1 specification
mcp/server.mjs              Zero-dependency MCP stdio server
```

---

## Non-Negotiable Rules (What NOT to Do)

1. **No API keys or secrets**: Never add a provider or environment variable that requires an API key, OAuth token, or paid subscription.
2. **Never break `v1` routes**: Keep all existing `v1` endpoints (`/health`, `/search`, `/meta/...`, `/scores/...`, `/credits/...`, `/person/...`, `/similar/...`, `/trending/...`, `/streaming/...`, `/tv/...`, `/anime/search`, `/images/...`, `/img/...`, `/cinemeta/...`) untouched and functional.
3. **Never delete existing code**: If replacing behavior in `v1`, preserve the original as a commented block or move it to `_preserved/`.
4. **Fail-soft enrichment**: An upstream timeout or 5xx must never crash an endpoint or return a `500` when other providers succeed.
5. **No fake data or video hosting claims**: Never fabricate metadata or claim `iptv-org` / `radiobrowser` metadata represents hosted video streams.
6. **Cache API compatibility**: `caches.default` only exists in Cloudflare Workers/Pages; on Node/Vercel `caches` is `undefined` and must no-op cleanly.
