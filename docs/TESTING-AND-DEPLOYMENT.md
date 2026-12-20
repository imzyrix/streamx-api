# Testing & Deployment Guide

## Local Verification

Run syntax checks across all `.js` and `.mjs` files and execute the `node:test` suite from inside `api/`:

```bash
find functions server api mcp tests -type f \( -name '*.js' -o -name '*.mjs' \) -exec node --check {} +
npm test
```

### What `tests/v2.test.mjs` Covers
- Category taxonomy completeness and subcategory resolution (`k-dramas`, `ova`).
- Unified schema normalization, canonical IDs, provenance tracking, and strict deduplication.
- Resilience: `singleFlight` deduplication, stale cache fallback, circuit breaker state transitions, and client IP rate limiting.
- End-to-end `handle(request)` routing for `v1` and `v2` endpoints using mocked `fetch` responses (including simulated TVmaze `503` failure isolation).

---

## Live Upstream Verification (After Deployment / With Network)

Start the local server (`npm start` on port `8788`) or deploy to Cloudflare Pages (`npm run deploy`), then test:

- `GET /health` and `GET /v2/health`
- `GET /v2/providers?check=1` (runs live probes against all enabled providers)
- `GET /v2/categories`
- `GET /v2/search?q=Naruto`
- `GET /v2/search?q=Breaking%20Bad`
- `GET /v2/search?q=Interstellar`
- `GET /v2/search?q=One%20Piece&type=anime`
- `GET /v2/live/channels?country=US`
- `GET /v2/live/radio?q=BBC`
- `GET /v2/sports/f1:2024:1`
- `GET /v2/book/1342`

---

## Deployment Notes
- **Cloudflare Pages**: Uses `wrangler.toml` (`pages_build_output_dir = "public"`, `CACHE_TTL = 86400`) and `public/_routes.json`. No environment secrets are required.
- **Node / Docker / Railway / Render / Fly**: Uses `server/index.js` and `Dockerfile`; optional `PORT` env var (default `8788`).
- **Vercel**: Uses `vercel.json` and `api/index.js`.
