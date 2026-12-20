import { fail, json, readQuery } from "../_lib/upstream.js";
import { discoverAll } from "../_lib/v2/aggregator.js";
import { checkClientRateLimit } from "../_lib/v2/resilience.js";

export async function onRequestGet(context) {
  const rate = checkClientRateLimit(context.request, 120, 60_000);
  if (!rate.allowed) return fail("Rate limit exceeded. Retry shortly.", 429);

  const query = readQuery(context.request);
  const limit = Math.min(Math.max(Number(query.limit) || 20, 1), 50);
  const page = Math.max(Number(query.page) || 1, 1);

  const result = await discoverAll(context, {
    type: query.type || null,
    category: query.category || null,
    genre: query.genre || null,
    year: query.year || null,
    country: query.country || query.region || null,
    language: query.language || null,
    sort: query.sort || "popularity",
    limit,
    page,
  });

  return json(
    {
      ok: true,
      filters: {
        type: query.type || null,
        category: query.category || null,
        genre: query.genre || null,
        year: query.year || null,
        country: query.country || query.region || null,
        language: query.language || null,
        sort: query.sort || "popularity",
        page,
        limit,
      },
      count: result.items.length,
      results: result.items,
      providers: result.providers,
    },
    { ttl: 7200 },
  );
}
