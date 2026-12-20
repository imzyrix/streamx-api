// Holodex API v2 requires an X-APIKEY header per official documentation.
// StreamX API enforces zero API keys / secrets, so Holodex live calls are
// intentionally disabled and VTuber discovery falls back to Wikidata + YouTube RSS.

export const holodexAdapter = {
  id: "holodex",
  name: "Holodex",
  website: "https://holodex.net",
  auth: "X-APIKEY required (disabled in keyless mode)",
  rateLimit: "Requires registered API key",
  license: "Holodex Terms of Service",
  limitations: "Official Holodex v2 API requires X-APIKEY; disabled in StreamX keyless mode. VTubers are served via Wikidata + YouTube RSS instead.",
  supportedTypes: ["vtuber"],
  supportedCategories: ["vtubers-creators"],
  operations: [],
  enabled: false,
};
