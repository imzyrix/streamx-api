import { fail, json } from "../../../_lib/upstream.js";
import { imageManifest } from "../../../_lib/images.js";
import { getDetails } from "../../../_lib/v2/aggregator.js";
import { normalizeV2Type, parseCanonicalId } from "../../../_lib/v2/schema.js";

export async function onRequestGet(context) {
  const { type, id } = context.params || {};
  if (!type || !id) return fail("Missing type or id.", 400);

  const parsed = parseCanonicalId(id);
  const rawId = parsed?.providerId || id;
  const normalized = normalizeV2Type(type);
  const origin = new URL(context.request.url).origin;

  if (/^tt\d+$/i.test(rawId) && (normalized === "movie" || normalized === "series")) {
    return json(
      {
        ok: true,
        id: rawId,
        type: normalized,
        images: imageManifest(rawId, origin),
        source: "metahub",
      },
      { ttl: 86400 },
    );
  }

  const item = await getDetails(context, { type: normalized, id: rawId, origin, enrich: false });
  if (!item) return fail(`Images for "${id}" not found.`, 404);

  return json(
    {
      ok: true,
      id: item.id,
      type: normalized,
      images: item.images,
      sources: item.sources,
    },
    { ttl: 86400 },
  );
}
