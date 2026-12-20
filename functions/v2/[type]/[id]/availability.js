import { fail, json, readQuery } from "../../../_lib/upstream.js";
import { justwatchAdapter } from "../../../_lib/v2/adapters/justwatch.js";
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
  const country = String(query.country || "US").toUpperCase();

  const item = await getDetails(context, { type: normalized, id: rawId, origin, enrich: false });
  if (!item || !item.title) return fail(`Title "${id}" not found.`, 404);

  const jwRes = await justwatchAdapter.availability(context, {
    title: item.title,
    year: item.releaseYear,
    type: normalized === "series" ? "series" : "movie",
    country,
  });

  return json(
    {
      ok: true,
      id: item.id,
      title: item.title,
      country,
      availability: jwRes?.data || { source: "justwatch", country, providers: [] },
      note: jwRes?.data ? null : "No streaming offers found for this title/region.",
    },
    { ttl: 86400 },
  );
}
