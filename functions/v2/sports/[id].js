import { fail, json } from "../../_lib/upstream.js";
import { getDetails } from "../../_lib/v2/aggregator.js";

export async function onRequestGet(context) {
  const id = context.params?.id;
  if (!id) return fail("Missing sports id (e.g., f1:2024:1, f1:standings:2024, or ol:<matchId>).", 400);
  const origin = new URL(context.request.url).origin;
  const item = await getDetails(context, { type: "sports", id, origin, enrich: true });
  if (!item) return fail(`Sports event "${id}" not found.`, 404);
  return json({ ok: true, data: item }, { ttl: 14400 });
}
