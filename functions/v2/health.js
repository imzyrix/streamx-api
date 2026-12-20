import { json } from "../_lib/upstream.js";
import { PROVIDERS } from "../_lib/v2/aggregator.js";
import { listCategories } from "../_lib/v2/categories.js";
import { SUPPORTED_TYPES } from "../_lib/v2/schema.js";

export function onRequestGet() {
  return json(
    {
      ok: true,
      service: "streamx-api",
      version: "2.0.0",
      apiVersion: "v2",
      requiresApiKey: false,
      providerCount: PROVIDERS.length,
      categoryCount: listCategories().length,
      supportedTypes: SUPPORTED_TYPES,
      endpoints: {
        categories: "/v2/categories",
        category: "/v2/categories/:category",
        search: "/v2/search?q=&type=&category=&region=&language=&genre=&limit=&page=",
        discover: "/v2/discover?type=&category=&genre=&year=&country=&language=&sort=&limit=&page=",
        trending: "/v2/trending?type=&category=&region=&limit=&page=",
        popular: "/v2/popular?type=&category=&limit=&page=",
        details: "/v2/:type/:id?enrich=1",
        credits: "/v2/:type/:id/credits",
        images: "/v2/:type/:id/images",
        episodes: "/v2/:type/:id/episodes",
        related: "/v2/:type/:id/related",
        availability: "/v2/:type/:id/availability?country=US",
        person: "/v2/person/:id",
        music: "/v2/music/:id",
        book: "/v2/book/:id",
        manga: "/v2/manga/:id",
        sports: "/v2/sports/:id",
        liveChannels: "/v2/live/channels?q=&country=&category=&limit=&offset=",
        liveRadio: "/v2/live/radio?q=&country=&tag=&limit=&offset=",
        providers: "/v2/providers?check=1",
        providerCheck: "/v2/providers/:id",
        health: "/v2/health",
      },
      time: new Date().toISOString(),
    },
    { headers: { "cache-control": "no-store" } },
  );
}
