import { onRequestGet as health } from "../functions/health.js";
import { onRequestGet as search } from "../functions/search.js";
import { onRequestGet as imdbSearch } from "../functions/imdb/search.js";
import { onRequestGet as animeSearch } from "../functions/anime/search.js";
import { onRequestGet as catalog } from "../functions/catalog/[type]/[catalog].js";
import { onRequestGet as meta } from "../functions/meta/[type]/[id].js";
import { onRequestGet as scores } from "../functions/scores/[type]/[id].js";
import { onRequestGet as credits } from "../functions/credits/[type]/[id].js";
import { onRequestGet as person } from "../functions/person/[id].js";
import { onRequestGet as similar } from "../functions/similar/[type]/[id].js";
import { onRequestGet as trending } from "../functions/trending/[type].js";
import { onRequestGet as streaming } from "../functions/streaming/[type]/[id].js";
import { onRequestGet as tv } from "../functions/tv/[id].js";
import { onRequestGet as images } from "../functions/images/[type]/[id].js";
import { onRequestGet as img } from "../functions/img/[[path]].js";
import { onRequestGet as cinemeta } from "../functions/cinemeta/[[path]].js";
import { onRequestGet as v2Health } from "../functions/v2/health.js";
import { onRequestGet as v2Categories } from "../functions/v2/categories/index.js";
import { onRequestGet as v2Category } from "../functions/v2/categories/[category].js";
import { onRequestGet as v2Providers } from "../functions/v2/providers/index.js";
import { onRequestGet as v2ProviderCheck } from "../functions/v2/providers/[id].js";
import { onRequestGet as v2Search } from "../functions/v2/search.js";
import { onRequestGet as v2Discover } from "../functions/v2/discover.js";
import { onRequestGet as v2Trending } from "../functions/v2/trending.js";
import { onRequestGet as v2Popular } from "../functions/v2/popular.js";
import { onRequestGet as v2LiveChannels } from "../functions/v2/live/channels.js";
import { onRequestGet as v2LiveRadio } from "../functions/v2/live/radio.js";
import { onRequestGet as v2Person } from "../functions/v2/person/[id].js";
import { onRequestGet as v2Music } from "../functions/v2/music/[id].js";
import { onRequestGet as v2Book } from "../functions/v2/book/[id].js";
import { onRequestGet as v2Manga } from "../functions/v2/manga/[id].js";
import { onRequestGet as v2Sports } from "../functions/v2/sports/[id].js";
import { onRequestGet as v2Credits } from "../functions/v2/[type]/[id]/credits.js";
import { onRequestGet as v2Images } from "../functions/v2/[type]/[id]/images.js";
import { onRequestGet as v2Episodes } from "../functions/v2/[type]/[id]/episodes.js";
import { onRequestGet as v2Related } from "../functions/v2/[type]/[id]/related.js";
import { onRequestGet as v2Availability } from "../functions/v2/[type]/[id]/availability.js";
import { onRequestGet as v2Details } from "../functions/v2/[type]/[id].js";

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET,HEAD,OPTIONS",
  "access-control-allow-headers": "content-type,authorization",
  "access-control-max-age": "86400",
};

const ROUTES = [
  { re: /^\/$/, handler: () => welcome() },
  { re: /^\/health$/, handler: health },
  { re: /^\/search$/, handler: search },
  { re: /^\/imdb\/search$/, handler: imdbSearch },
  { re: /^\/anime\/search$/, handler: animeSearch },
  { re: /^\/catalog\/([^/]+)(?:\/([^/]+))?$/, handler: catalog, params: (m) => ({ type: m[1], catalog: m[2] || "top" }) },
  { re: /^\/meta\/([^/]+)\/([^/]+)$/, handler: meta, params: (m) => ({ type: m[1], id: m[2] }) },
  { re: /^\/scores\/([^/]+)\/([^/]+)$/, handler: scores, params: (m) => ({ type: m[1], id: m[2] }) },
  { re: /^\/credits\/([^/]+)\/([^/]+)$/, handler: credits, params: (m) => ({ type: m[1], id: m[2] }) },
  { re: /^\/person\/([^/]+)$/, handler: person, params: (m) => ({ id: m[1] }) },
  { re: /^\/similar\/([^/]+)\/([^/]+)$/, handler: similar, params: (m) => ({ type: m[1], id: m[2] }) },
  { re: /^\/trending\/([^/]+)$/, handler: trending, params: (m) => ({ type: m[1] }) },
  { re: /^\/streaming\/([^/]+)\/([^/]+)$/, handler: streaming, params: (m) => ({ type: m[1], id: m[2] }) },
  { re: /^\/tv\/([^/]+)$/, handler: tv, params: (m) => ({ id: m[1] }) },
  { re: /^\/images\/([^/]+)\/([^/]+)$/, handler: images, params: (m) => ({ type: m[1], id: m[2] }) },
  { re: /^\/img\/(.+)$/, handler: img, params: (m) => ({ path: m[1].split("/") }) },
  { re: /^\/cinemeta\/?(.*)$/, handler: cinemeta, params: (m) => ({ path: m[1] ? m[1].split("/") : [] }) },
  { re: /^\/v2\/health$/, handler: v2Health },
  { re: /^\/v2\/categories$/, handler: v2Categories },
  { re: /^\/v2\/categories\/([^/]+)$/, handler: v2Category, params: (m) => ({ category: decodeURIComponent(m[1]) }) },
  { re: /^\/v2\/providers$/, handler: v2Providers },
  { re: /^\/v2\/providers\/([^/]+)$/, handler: v2ProviderCheck, params: (m) => ({ id: decodeURIComponent(m[1]) }) },
  { re: /^\/v2\/search$/, handler: v2Search },
  { re: /^\/v2\/discover$/, handler: v2Discover },
  { re: /^\/v2\/trending$/, handler: v2Trending },
  { re: /^\/v2\/popular$/, handler: v2Popular },
  { re: /^\/v2\/live\/channels$/, handler: v2LiveChannels },
  { re: /^\/v2\/live\/radio$/, handler: v2LiveRadio },
  { re: /^\/v2\/person\/([^/]+)$/, handler: v2Person, params: (m) => ({ id: decodeURIComponent(m[1]) }) },
  { re: /^\/v2\/music\/([^/]+)$/, handler: v2Music, params: (m) => ({ id: decodeURIComponent(m[1]) }) },
  { re: /^\/v2\/book\/([^/]+)$/, handler: v2Book, params: (m) => ({ id: decodeURIComponent(m[1]) }) },
  { re: /^\/v2\/manga\/([^/]+)$/, handler: v2Manga, params: (m) => ({ id: decodeURIComponent(m[1]) }) },
  { re: /^\/v2\/sports\/([^/]+)$/, handler: v2Sports, params: (m) => ({ id: decodeURIComponent(m[1]) }) },
  { re: /^\/v2\/([^/]+)\/([^/]+)\/credits$/, handler: v2Credits, params: (m) => ({ type: m[1], id: decodeURIComponent(m[2]) }) },
  { re: /^\/v2\/([^/]+)\/([^/]+)\/images$/, handler: v2Images, params: (m) => ({ type: m[1], id: decodeURIComponent(m[2]) }) },
  { re: /^\/v2\/([^/]+)\/([^/]+)\/episodes$/, handler: v2Episodes, params: (m) => ({ type: m[1], id: decodeURIComponent(m[2]) }) },
  { re: /^\/v2\/([^/]+)\/([^/]+)\/related$/, handler: v2Related, params: (m) => ({ type: m[1], id: decodeURIComponent(m[2]) }) },
  { re: /^\/v2\/([^/]+)\/([^/]+)\/availability$/, handler: v2Availability, params: (m) => ({ type: m[1], id: decodeURIComponent(m[2]) }) },
  { re: /^\/v2\/([^/]+)\/([^/]+)$/, handler: v2Details, params: (m) => ({ type: m[1], id: decodeURIComponent(m[2]) }) },
];

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body, null, 2), {
    status,
    headers: { ...CORS, "content-type": "application/json; charset=utf-8" },
  });
}

function welcome() {
  return jsonResponse({
    ok: true,
    service: "streamx-api",
    message: "Keyless movie & TV metadata, artwork, scores and where-to-watch API.",
    health: "/health",
    docs: "https://github.com/imzyrix/streamx-api",
  });
}

export async function handle(request) {
  const method = (request.method || "GET").toUpperCase();
  if (method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS });
  }
  if (method !== "GET" && method !== "HEAD") {
    return jsonResponse({ ok: false, error: "Method not allowed. Use GET." }, 405);
  }

  const url = new URL(request.url);
  const path = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, "") : url.pathname;

  for (const route of ROUTES) {
    const match = route.re.exec(path);
    if (!match) continue;
    const params = route.params ? route.params(match) : {};
    const context = {
      request,
      params,
      env: typeof process !== "undefined" && process.env ? process.env : {},
      waitUntil: () => {},
      next: async () => new Response(null, { status: 404 }),
    };
    try {
      const response = await route.handler(context);
      if (response instanceof Response) {
        const headers = new Headers(response.headers);
        for (const [key, value] of Object.entries(CORS)) {
          if (!headers.has(key)) headers.set(key, value);
        }
        return new Response(response.body, { status: response.status, headers });
      }
      return response;
    } catch (error) {
      return jsonResponse({ ok: false, error: "Internal error", detail: String((error && error.message) || error) }, 500);
    }
  }

  return jsonResponse({ ok: false, error: "Not found", path }, 404);
}
