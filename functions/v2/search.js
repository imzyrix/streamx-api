import { fail, json, readQuery } from "../_lib/upstream.js";
import { searchAll } from "../_lib/v2/aggregator.js";
import { checkClientRateLimit } from "../_lib/v2/resilience.js";

export async function onRequestGet(context) {
  const rate = checkClientRateLimit(context.request, 120, 60_000);
  if (!rate.allowed) return fail("Rate limit exceeded. Retry shortly.", 429);

  const query = readQuery(context.request);
  const term = String(query.q || query.query || query.search || "").trim();
  if (!term) return fail("Missing search term. Add ?q=<query>.", 400);

  const limit = Math.min(Math.max(Number(query.limit) || 20, 1), 50);
  const page = Math.max(Number(query.page) || 1, 1);

  const result = await searchAll(context, {
    query: term,
    type: query.type || null,
    category: query.category || null,
    region: query.region || query.country || null,
    language: query.language || null,
    genre: query.genre || null,
    limit,
    page,
  });

  return json(
    {
      ok: true,
      query: {
        q: term,
        type: query.type || null,
        category: query.category || null,
        region: query.region || query.country || null,
        language: query.language || null,
        genre: query.genre || null,
        page,
        limit,
      },
      count: result.items.length,
      total: result.total,
      results: result.items,
      providers: result.providers,
    },
    { ttl: 3600 },
  );
}
