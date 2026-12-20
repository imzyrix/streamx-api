import { fail, json } from "../../_lib/upstream.js";
import { listProviderMetadata, PROVIDER_MAP, runProviderHealthCheck } from "../../_lib/v2/aggregator.js";

export async function onRequestGet(context) {
  const id = String(context.params?.id || "").trim().toLowerCase();
  if (!PROVIDER_MAP.has(id)) {
    return fail(`Unknown provider "${id}". List all providers at /v2/providers.`, 404);
  }
  const live = await runProviderHealthCheck(id);
  const meta = listProviderMetadata({ [id]: live }).find((p) => p.id === id);
  return json(
    {
      ok: true,
      provider: meta,
      checkedAt: new Date().toISOString(),
    },
    { headers: { "cache-control": "no-store" } },
  );
}
