import { fail, json } from "../../../_lib/upstream.js";
import { wikidataAdapter } from "../../../_lib/v2/adapters/wikidata.js";
import { getDetails } from "../../../_lib/v2/aggregator.js";
import { normalizeV2Type, parseCanonicalId } from "../../../_lib/v2/schema.js";

export async function onRequestGet(context) {
  const { type, id } = context.params || {};
  if (!type || !id) return fail("Missing type or id.", 400);

  const parsed = parseCanonicalId(id);
  const rawId = parsed?.providerId || id;
  const normalized = normalizeV2Type(type);
  const origin = new URL(context.request.url).origin;

  const [item, wdCredits] = await Promise.all([
    getDetails(context, { type: normalized, id: rawId, origin, enrich: false }),
    /^tt\d+$/i.test(rawId) ? wikidataAdapter.credits(context, rawId) : Promise.resolve(null),
  ]);

  if (!item && !wdCredits?.data) return fail(`Credits for "${id}" not found.`, 404);

  return json(
    {
      ok: true,
      id: item?.id || rawId,
      type: normalized,
      cast: wdCredits?.data?.cast?.length ? wdCredits.data.cast : item?.cast || [],
      crew: wdCredits?.data?.crew?.length ? wdCredits.data.crew : item?.crew || [],
      creators: item?.creators || [],
      sources: [
        ...(item?.sources || []),
        ...(wdCredits?.data ? ["wikidata"] : []),
      ],
    },
    { ttl: 604800 },
  );
}
