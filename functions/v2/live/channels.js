import { json, readQuery } from "../../_lib/upstream.js";
import { iptvorgAdapter } from "../../_lib/v2/adapters/iptvorg.js";

export async function onRequestGet(context) {
  const query = readQuery(context.request);
  const limit = Math.min(Math.max(Number(query.limit) || 30, 1), 100);
  const offset = Math.max(Number(query.offset) || 0, 0);

  const res = await iptvorgAdapter.listChannels(context, {
    query: query.q || null,
    country: query.country || null,
    category: query.category || null,
    limit,
    offset,
  });

  return json(
    {
      ok: true,
      source: "iptv-org",
      note: "Directory metadata only; StreamX does not host or guarantee live video streams.",
      total: res.total,
      count: res.items.length,
      offset,
      limit,
      results: res.items,
      cache: res.cache,
    },
    { ttl: 86400 },
  );
}
