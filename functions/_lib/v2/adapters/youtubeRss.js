import { cachedProviderCall, fetchTextSafe } from "../resilience.js";
import { createRecord } from "../schema.js";

const YT_FEED = "https://www.youtube.com/feeds/videos.xml";

export const youtubeRssAdapter = {
  id: "youtube-rss",
  name: "YouTube Public RSS",
  website: "https://www.youtube.com",
  auth: "none",
  rateLimit: "Public Atom RSS feeds (no API key required)",
  license: "Public YouTube Atom feed metadata",
  limitations: "Requires a YouTube channel_id (UC...) or playlist_id; returns up to 15 latest uploads, no global keyword search.",
  supportedTypes: ["video", "vtuber"],
  supportedCategories: ["online-video", "vtubers-creators", "kids-family"],
  operations: ["details"],
  timeoutMs: 8000,
  cacheTtl: 1800,

  async channelFeed(context, channelId) {
    const clean = String(channelId || "").trim();
    if (!/^UC[\w-]{20,}$/i.test(clean)) return { items: [], cache: "SKIP", stale: false };
    const url = `${YT_FEED}?channel_id=${encodeURIComponent(clean)}`;
    const res = await cachedProviderCall(
      context,
      { providerId: "youtube-rss", cacheKey: url, ttlSec: 1800 },
      () => fetchTextSafe(url, { timeoutMs: 8000 }),
    );
    if (!res.data) return { items: [], cache: res.cache, stale: res.stale };
    return { items: parseAtomFeed(res.data, clean), cache: res.cache, stale: res.stale };
  },
};

function tagText(xml, tag) {
  const re = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i");
  const match = re.exec(xml);
  return match ? decodeXml(match[1].trim()) : null;
}

function decodeXml(str) {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function parseAtomFeed(xml, channelId) {
  const channelName = tagText(xml, "name");
  const entries = xml.match(/<entry>[\s\S]*?<\/entry>/gi) || [];
  return entries.map((entry) => {
    const videoId = tagText(entry, "yt:videoId");
    const title = tagText(entry, "title");
    const published = tagText(entry, "published");
    const desc = tagText(entry, "media:description");
    const thumbMatch = /<media:thumbnail[^>]+url="([^"]+)"/i.exec(entry);
    return createRecord({
      id: videoId || title,
      title,
      description: desc,
      type: "video",
      category: "online-video",
      format: "youtube-video",
      releaseDate: published,
      releaseYear: published ? Number(published.slice(0, 4)) : null,
      images: { thumbnail: thumbMatch ? thumbMatch[1] : null, poster: thumbMatch ? thumbMatch[1] : null },
      creators: channelName ? [{ name: channelName, role: "creator", id: channelId }] : [],
      externalIds: { youtubeVideo: videoId, youtubeChannel: channelId },
      officialWebsite: videoId ? `https://www.youtube.com/watch?v=${videoId}` : null,
      source: "youtube-rss",
    });
  });
}
