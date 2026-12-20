import { cachedProviderCall, fetchJsonSafe } from "../resilience.js";
import { createRecord } from "../schema.js";

const MB = "https://musicbrainz.org/ws/2";
const CAA = "https://coverartarchive.org";

export const musicbrainzAdapter = {
  id: "musicbrainz",
  name: "MusicBrainz",
  website: "https://musicbrainz.org",
  auth: "none",
  rateLimit: "1 request per second per IP (descriptive User-Agent required)",
  license: "CC0 (core data) / Cover Art Archive",
  limitations: "Strict 1 req/sec rate limit; no audio streaming.",
  supportedTypes: ["music"],
  supportedCategories: ["music", "live-entertainment"],
  operations: ["search", "details", "images"],
  timeoutMs: 9000,
  cacheTtl: 86400,

  async search(context, { query, kind = "all", limit = 10 }) {
    const entity =
      kind === "artist"
        ? "artist"
        : kind === "event" || kind === "concert" || kind === "festival"
          ? "event"
          : kind === "track"
            ? "recording"
            : "release-group";
    const q = kind === "single" ? `${query} AND primarytype:single` : query;
    const url = `${MB}/${entity}?query=${encodeURIComponent(q)}&fmt=json&limit=${Math.min(limit, 25)}`;
    const res = await cachedProviderCall(
      context,
      { providerId: "musicbrainz", cacheKey: url, ttlSec: 21600 },
      () => fetchJsonSafe(url, { timeoutMs: 9000 }),
    );

    if (!res.data) return { items: [], cache: res.cache, stale: res.stale };

    if (entity === "artist") {
      const artists = Array.isArray(res.data.artists) ? res.data.artists : [];
      return { items: artists.map(shapeArtist), cache: res.cache, stale: res.stale };
    }
    if (entity === "event") {
      const events = Array.isArray(res.data.events) ? res.data.events : [];
      return { items: events.map(shapeEvent), cache: res.cache, stale: res.stale };
    }
    if (entity === "recording") {
      const recordings = Array.isArray(res.data.recordings) ? res.data.recordings : [];
      return { items: recordings.map(shapeRecording), cache: res.cache, stale: res.stale };
    }
    const groups = Array.isArray(res.data["release-groups"]) ? res.data["release-groups"] : [];
    return { items: groups.map(shapeReleaseGroup), cache: res.cache, stale: res.stale };
  },

  async details(context, { id, kind = "release-group" }) {
    const cleanId = String(id || "").trim();
    if (!/^[0-9a-f-]{36}$/i.test(cleanId)) return { item: null, cache: "SKIP", stale: false };

    const tryOrder = kind === "artist"
      ? ["artist"]
      : kind === "recording"
        ? ["recording"]
        : ["release-group", "artist", "recording"];

    for (const entity of tryOrder) {
      const inc = entity === "release-group" ? "artists+tags+releases" : entity === "artist" ? "tags+release-groups+url-rels" : "artists+releases";
      const url = `${MB}/${entity}/${cleanId}?inc=${inc}&fmt=json`;
      const res = await cachedProviderCall(
        context,
        { providerId: "musicbrainz", cacheKey: url, ttlSec: 86400 },
        () => fetchJsonSafe(url, { timeoutMs: 9000 }),
      );
      if (res.data && res.data.id) {
        const item =
          entity === "artist"
            ? shapeArtist(res.data)
            : entity === "recording"
              ? shapeRecording(res.data)
              : shapeReleaseGroup(res.data);
        return { item, cache: res.cache, stale: res.stale };
      }
    }
    return { item: null, cache: "MISS", stale: false };
  },

  async healthCheck() {
    const started = Date.now();
    const data = await fetchJsonSafe(`${MB}/artist/5b11f4ce-a62d-471e-81fc-a69a8278c7da?fmt=json`, {
      timeoutMs: 6000,
      retries: 0,
    });
    return { ok: Boolean(data && data.id), latencyMs: Date.now() - started };
  },
};

function shapeArtist(a) {
  return createRecord({
    id: a.id,
    title: a.name || null,
    description: a.disambiguation || null,
    type: "music",
    category: "music",
    format: a.type ? a.type.toLowerCase() : "artist",
    country: a.country || null,
    releaseDate: a["life-span"]?.begin || null,
    status: a["life-span"]?.ended ? "ended" : "active",
    tags: Array.isArray(a.tags) ? a.tags.slice(0, 10).map((t) => t.name) : [],
    externalIds: { musicbrainz: a.id },
    officialWebsite: `https://musicbrainz.org/artist/${a.id}`,
    source: "musicbrainz",
  });
}

function shapeReleaseGroup(rg) {
  const artists = Array.isArray(rg["artist-credit"])
    ? rg["artist-credit"].map((c) => ({ name: c.name || c.artist?.name, role: "artist", id: c.artist?.id })).filter((c) => c.name)
    : [];
  const date = rg["first-release-date"] || null;
  const year = date ? Number(String(date).slice(0, 4)) : null;
  return createRecord({
    id: rg.id,
    title: rg.title || null,
    type: "music",
    category: "music",
    format: (rg["primary-type"] || "album").toLowerCase(),
    tags: Array.isArray(rg.tags) ? rg.tags.slice(0, 10).map((t) => t.name) : [],
    releaseDate: date,
    releaseYear: Number.isFinite(year) ? year : null,
    images: {
      poster: `${CAA}/release-group/${rg.id}/front-500`,
    },
    creators: artists,
    externalIds: { musicbrainz: rg.id },
    officialWebsite: `https://musicbrainz.org/release-group/${rg.id}`,
    source: "musicbrainz",
  });
}

function shapeRecording(rec) {
  const artists = Array.isArray(rec["artist-credit"])
    ? rec["artist-credit"].map((c) => ({ name: c.name || c.artist?.name, role: "artist", id: c.artist?.id })).filter((c) => c.name)
    : [];
  return createRecord({
    id: rec.id,
    title: rec.title || null,
    type: "music",
    category: "music",
    format: "track",
    runtime: rec.length ? Math.round(rec.length / 60000) : null,
    creators: artists,
    externalIds: { musicbrainz: rec.id },
    officialWebsite: `https://musicbrainz.org/recording/${rec.id}`,
    source: "musicbrainz",
  });
}

function shapeEvent(ev) {
  const begin = ev["life-span"]?.begin || null;
  const year = begin ? Number(String(begin).slice(0, 4)) : null;
  return createRecord({
    id: ev.id,
    title: ev.name || null,
    description: ev.disambiguation || null,
    type: "music",
    category: "live-entertainment",
    format: (ev.type || "concert").toLowerCase(),
    genres: ["Music"],
    tags: ["live", (ev.type || "concert").toLowerCase()],
    releaseDate: begin,
    releaseYear: Number.isFinite(year) ? year : null,
    externalIds: { musicbrainz: ev.id },
    officialWebsite: `https://musicbrainz.org/event/${ev.id}`,
    extra: { cancelled: Boolean(ev.cancelled), time: ev.time || null },
    source: "musicbrainz",
  });
}
