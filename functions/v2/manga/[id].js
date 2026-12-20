import { fail, json } from "../../_lib/upstream.js";
import { getDetails } from "../../_lib/v2/aggregator.js";

export async function onRequestGet(context) {
  const id = context.params?.id;
  if (!id) return fail("Missing manga id (MangaDex UUID or AniList numeric id).", 400);
  const origin = new URL(context.request.url).origin;
  const item = await getDetails(context, { type: "manga", id, origin, enrich: true });
  if (!item) return fail(`Manga "${id}" not found.`, 404);
  return json({ ok: true, data: item }, { ttl: 86400 });
}
