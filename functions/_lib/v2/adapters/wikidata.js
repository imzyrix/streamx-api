import { wikidataFacts } from "../../enrich.js";
import { credits as wikidataCredits, person as wikidataPerson, similar as wikidataSimilar } from "../../people.js";
import { cachedProviderCall, fetchJsonSafe } from "../resilience.js";
import { createRecord } from "../schema.js";

const WIKIDATA_API = "https://www.wikidata.org/w/api.php";
const WIKIDATA_SPARQL = "https://query.wikidata.org/sparql";

export const wikidataAdapter = {
  id: "wikidata",
  name: "Wikidata",
  website: "https://www.wikidata.org",
  auth: "none",
  rateLimit: "SPARQL endpoint can cold-start; cached 7 days",
  license: "CC0 1.0 Public Domain Dedication",
  limitations: "SPARQL queries may take 2–12s on cold start; timeout set to 12s+.",
  supportedTypes: ["movie", "series", "person", "vtuber", "music", "book"],
  supportedCategories: ["movies", "tv-series", "documentaries", "vtubers-creators", "music", "books-literature"],
  operations: ["search", "details", "credits", "related"],
  timeoutMs: 14000,
  cacheTtl: 604800,

  async facts(context, imdbId) {
    const key = `wikidata:facts:${imdbId}`;
    return cachedProviderCall(
      context,
      { providerId: "wikidata", cacheKey: key, ttlSec: 604800 },
      () => wikidataFacts(context, imdbId),
    );
  },

  async person(context, id) {
    const key = `wikidata:person:${id}`;
    return cachedProviderCall(
      context,
      { providerId: "wikidata", cacheKey: key, ttlSec: 604800 },
      () => wikidataPerson(context, id),
    );
  },

  async credits(context, imdbId) {
    const key = `wikidata:credits:${imdbId}`;
    return cachedProviderCall(
      context,
      { providerId: "wikidata", cacheKey: key, ttlSec: 604800 },
      () => wikidataCredits(context, imdbId),
    );
  },

  async similar(context, imdbId) {
    const key = `wikidata:similar:${imdbId}`;
    return cachedProviderCall(
      context,
      { providerId: "wikidata", cacheKey: key, ttlSec: 604800 },
      () => wikidataSimilar(context, imdbId),
    );
  },

  async searchVTubers(context, { query, limit = 10 }) {
    const q = String(query || "").trim();
    if (!q) return { items: [], cache: "SKIP", stale: false };
    const safeQ = q.replace(/["\\]/g, "");
    const sparql = `SELECT ?item ?itemLabel ?itemDescription ?yt ?agencyLabel WHERE {
      ?item wdt:P106 wd:Q58074754 .
      ?item rdfs:label ?itemLabel .
      FILTER(LANG(?itemLabel)="en" && CONTAINS(LCASE(?itemLabel), LCASE("${safeQ}")))
      OPTIONAL { ?item wdt:P2397 ?yt }
      OPTIONAL { ?item wdt:P108|wdt:P463 ?agency . ?agency rdfs:label ?agencyLabel FILTER(LANG(?agencyLabel)="en") }
      SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
    } LIMIT ${Math.min(limit, 20)}`;

    const key = `wikidata:vtuber:${safeQ.toLowerCase()}:${limit}`;
    const res = await cachedProviderCall(
      context,
      { providerId: "wikidata", cacheKey: key, ttlSec: 604800 },
      async () => {
        const url = `${WIKIDATA_SPARQL}?format=json&query=${encodeURIComponent(sparql)}`;
        const data = await fetchJsonSafe(url, { timeoutMs: 12000, headers: { accept: "application/sparql-results+json" } });
        return data?.results?.bindings || [];
      },
    );

    const rows = Array.isArray(res.data) ? res.data : [];
    const items = rows.map((row) => {
      const qid = row.item?.value?.split("/").pop() || null;
      const yt = row.yt?.value || null;
      return createRecord({
        id: qid,
        title: row.itemLabel?.value || null,
        description: row.itemDescription?.value || null,
        type: "vtuber",
        category: "vtubers-creators",
        tags: ["vtuber"],
        studios: row.agencyLabel?.value ? [row.agencyLabel.value] : [],
        externalIds: { wikidata: qid, youtubeChannel: yt },
        officialWebsite: yt ? `https://www.youtube.com/channel/${yt}` : qid ? `https://www.wikidata.org/wiki/${qid}` : null,
        source: "wikidata",
      });
    });
    return { items, cache: res.cache, stale: res.stale };
  },

  async searchCreators(context, { query, limit = 10 }) {
    const q = String(query || "").trim();
    if (!q) return { items: [], cache: "SKIP", stale: false };
    const safeQ = q.replace(/["\\]/g, "");
    const sparql = `SELECT ?item ?itemLabel ?itemDescription ?yt WHERE {
      ?item wdt:P2397 ?yt .
      ?item rdfs:label ?itemLabel .
      FILTER(LANG(?itemLabel)="en" && CONTAINS(LCASE(?itemLabel), LCASE("${safeQ}")))
      SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
    } LIMIT ${Math.min(limit, 20)}`;

    const key = `wikidata:creator:${safeQ.toLowerCase()}:${limit}`;
    const res = await cachedProviderCall(
      context,
      { providerId: "wikidata", cacheKey: key, ttlSec: 604800 },
      async () => {
        const url = `${WIKIDATA_SPARQL}?format=json&query=${encodeURIComponent(sparql)}`;
        const data = await fetchJsonSafe(url, { timeoutMs: 12000, headers: { accept: "application/sparql-results+json" } });
        return data?.results?.bindings || [];
      },
    );

    const rows = Array.isArray(res.data) ? res.data : [];
    const items = rows.map((row) => {
      const qid = row.item?.value?.split("/").pop() || null;
      const yt = row.yt?.value || null;
      return createRecord({
        id: qid || yt,
        title: row.itemLabel?.value || null,
        description: row.itemDescription?.value || null,
        type: "video",
        category: "online-video",
        format: "youtube-channel",
        tags: ["creator", "youtube-channel"],
        externalIds: { wikidata: qid, youtubeChannel: yt },
        officialWebsite: yt ? `https://www.youtube.com/channel/${yt}` : null,
        source: "wikidata",
      });
    });
    return { items, cache: res.cache, stale: res.stale };
  },

  async searchEntities(context, { query, limit = 10 }) {
    const url = `${WIKIDATA_API}?action=wbsearchentities&search=${encodeURIComponent(query)}&language=en&format=json&limit=${limit}`;
    const res = await cachedProviderCall(
      context,
      { providerId: "wikidata", cacheKey: url, ttlSec: 86400 },
      () => fetchJsonSafe(url, { timeoutMs: 8000 }),
    );
    const list = Array.isArray(res.data?.search) ? res.data.search : [];
    return {
      items: list.map((e) => ({
        id: e.id,
        title: e.label || null,
        description: e.description || null,
        url: e.concepturi || null,
      })),
      cache: res.cache,
      stale: res.stale,
    };
  },

  async healthCheck() {
    const started = Date.now();
    const data = await fetchJsonSafe(`${WIKIDATA_API}?action=wbgetentities&ids=Q42&props=info&format=json`, {
      timeoutMs: 6000,
      retries: 0,
    });
    return { ok: Boolean(data?.entities?.Q42), latencyMs: Date.now() - started };
  },
};
