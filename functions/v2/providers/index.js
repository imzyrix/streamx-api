import { json, readQuery } from "../../_lib/upstream.js";
import { listProviderMetadata, PROVIDERS, runProviderHealthCheck } from "../../_lib/v2/aggregator.js";

export async function onRequestGet(context) {
  const query = readQuery(context.request);
  const runLive = query.check === "1" || query.check === "true";

  const liveChecks = {};
  if (runLive) {
    const checks = await Promise.all(PROVIDERS.map((p) => runProviderHealthCheck(p.id)));
    for (const c of checks) {
      if (c) liveChecks[c.id] = c;
    }
  }

  const providers = listProviderMetadata(liveChecks);
  return json(
    {
      ok: true,
      count: providers.length,
      liveChecked: runLive,
      providers,
      note: runLive
        ? "Live availability probes executed for enabled providers."
        : "Pass ?check=1 to run live availability probes against all enabled providers.",
      checkedAt: new Date().toISOString(),
    },
    { headers: { "cache-control": "no-store" } },
  );
}
