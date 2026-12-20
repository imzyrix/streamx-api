import { json, readQuery } from "../../_lib/upstream.js";
import { radiobrowserAdapter } from "../../_lib/v2/adapters/radiobrowser.js";

export async function onRequestGet(context) {
  const query = readQuery(context.request);
  const limit = Math.min(Math.max(Number(query.limit) || 25, 1), 50);
  const offset = Math.max(Number(query.offset) || 0, 0);

  const res = await radiobrowserAdapter.listStations(context, {
    query: query.q || null,
    country: query.country || null,
    tag: query.tag || null,
    limit,
    offset,
  });

  return json(
    {
      ok: true,
      source: "radiobrowser",
      note: "Station directory metadata and public stream URLs only.",
      count: res.items.length,
      offset,
      limit,
      results: res.items,
      cache: res.cache,
    },
    { ttl: 3600 },
  );
}
