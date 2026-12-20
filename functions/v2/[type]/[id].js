import { fail, json, readQuery } from "../../_lib/upstream.js";
import { getDetails } from "../../_lib/v2/aggregator.js";
import { normalizeV2Type } from "../../_lib/v2/schema.js";

export async function onRequestGet(context) {
  const { type, id } = context.params || {};
  if (!type || !id) return fail("Missing type or id. Example: /v2/movie/tt0133093", 400);

  const query = readQuery(context.request);
  const enrich = query.enrich !== "0";
  const origin = new URL(context.request.url).origin;
  const normalized = normalizeV2Type(type);

  const item = await getDetails(context, { type: normalized, id, origin, enrich });
  if (!item) return fail(`Item "${id}" of type "${normalized}" not found.`, 404);

  return json({ ok: true, data: item }, { ttl: 86400 });
}
