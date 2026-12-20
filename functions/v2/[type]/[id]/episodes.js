import { fail, json, readQuery } from "../../../_lib/upstream.js";
import { getDetails } from "../../../_lib/v2/aggregator.js";
import { normalizeV2Type, parseCanonicalId } from "../../../_lib/v2/schema.js";

export async function onRequestGet(context) {
  const { type, id } = context.params || {};
  if (!type || !id) return fail("Missing type or id.", 400);

  const parsed = parseCanonicalId(id);
  const rawId = parsed?.providerId || id;
  const normalized = normalizeV2Type(type);
  const origin = new URL(context.request.url).origin;
  const query = readQuery(context.request);

  const item = await getDetails(context, { type: normalized, id: rawId, origin, enrich: false });
  if (!item) return fail(`Episodes for "${id}" not found.`, 404);

  let episodes = item.episodes || [];
  if (query.season != null && query.season !== "") {
    episodes = episodes.filter((ep) => Number(ep.season) === Number(query.season));
  }

  return json(
    {
      ok: true,
      id: item.id,
      type: normalized,
      seasons: item.seasons || [],
      count: episodes.length,
      episodes,
      sources: item.sources,
    },
    { ttl: 21600 },
  );
}
