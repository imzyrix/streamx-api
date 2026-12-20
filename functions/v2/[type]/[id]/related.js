import { fail, json } from "../../../_lib/upstream.js";
import { wikidataAdapter } from "../../../_lib/v2/adapters/wikidata.js";
import { parseCanonicalId } from "../../../_lib/v2/schema.js";

export async function onRequestGet(context) {
  const { type, id } = context.params || {};
  if (!type || !id) return fail("Missing type or id.", 400);

  const parsed = parseCanonicalId(id);
  const rawId = parsed?.providerId || id;

  if (!/^tt\d+$/i.test(rawId)) {
    return json(
      {
        ok: true,
        id: rawId,
        type,
        related: [],
        note: "Related works graph currently supports IMDb IDs (tt...) via Wikidata.",
      },
      { ttl: 86400 },
    );
  }

  const res = await wikidataAdapter.similar(context, rawId);
  const data = res?.data;
  if (!data) return fail(`Related titles for "${id}" not found.`, 404);

  return json(
    {
      ok: true,
      id: rawId,
      type,
      related: data,
      source: "wikidata",
    },
    { ttl: 604800 },
  );
}
