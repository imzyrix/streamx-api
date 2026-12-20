export const CATEGORY_TAXONOMY = [
  {
    id: "movies",
    name: "Movies",
    description: "Feature films, regional cinema, short films, independent films, documentaries, and animated/TV movies.",
    canonicalTypes: ["movie"],
    defaultProviders: ["cinemeta", "wikidata", "wikipedia", "justwatch", "imdb-suggestion"],
    subcategories: [
      { id: "hollywood", name: "Hollywood", type: "movie", regions: ["US"], languages: ["en"], genres: [], tags: ["hollywood"] },
      { id: "bollywood", name: "Bollywood", type: "movie", regions: ["IN"], languages: ["hi"], genres: [], tags: ["bollywood", "hindi"] },
      { id: "regional-indian-cinema", name: "Regional Indian Cinema", type: "movie", regions: ["IN"], languages: ["ta", "te", "ml", "kn", "bn", "mr", "pa"], genres: [], tags: ["indian-cinema", "regional"] },
      { id: "international-cinema", name: "International Cinema", type: "movie", regions: [], languages: [], genres: [], tags: ["international", "world-cinema"] },
      { id: "short-films", name: "Short Films", type: "movie", regions: [], languages: [], genres: ["Short"], tags: ["short-film"] },
      { id: "independent-films", name: "Independent Films", type: "movie", regions: [], languages: [], genres: [], tags: ["indie", "independent"] },
      { id: "documentary-movies", name: "Documentaries", type: "movie", regions: [], languages: [], genres: ["Documentary"], tags: ["documentary"] },
      { id: "animated-movies", name: "Animated Movies", type: "movie", regions: [], languages: [], genres: ["Animation"], tags: ["animation"] },
      { id: "anime-movies", name: "Anime Movies", type: "anime", format: "MOVIE", regions: ["JP"], languages: ["ja"], genres: ["Animation", "Anime"], tags: ["anime", "movie"] },
      { id: "tv-movies", name: "TV Movies", type: "movie", regions: [], languages: [], genres: [], tags: ["tv-movie"] },
    ],
  },
  {
    id: "tv-series",
    name: "TV and Series",
    description: "Scripted series, web series, mini-series, sitcoms, reality, talk, game shows, and soap operas.",
    canonicalTypes: ["series"],
    defaultProviders: ["cinemeta", "tvmaze", "wikidata", "wikipedia", "justwatch"],
    subcategories: [
      { id: "tv-series", name: "TV Series", type: "series", regions: [], languages: [], genres: [], tags: ["tv-series"] },
      { id: "web-series", name: "Web Series", type: "series", regions: [], languages: [], genres: [], tags: ["web-series", "streaming"] },
      { id: "mini-series", name: "Mini-Series", type: "series", regions: [], languages: [], genres: [], tags: ["miniseries"] },
      { id: "sitcoms", name: "Sitcoms", type: "series", regions: [], languages: [], genres: ["Comedy"], tags: ["sitcom"] },
      { id: "reality-shows", name: "Reality Shows", type: "series", regions: [], languages: [], genres: ["Reality-TV", "Reality"], tags: ["reality"] },
      { id: "talk-shows", name: "Talk Shows", type: "series", regions: [], languages: [], genres: ["Talk-Show"], tags: ["talk-show"] },
      { id: "game-shows", name: "Game Shows", type: "series", regions: [], languages: [], genres: ["Game-Show"], tags: ["game-show"] },
      { id: "soap-operas", name: "Soap Operas", type: "series", regions: [], languages: [], genres: ["Drama"], tags: ["soap-opera"] },
      { id: "drama-series", name: "Drama Series", type: "series", regions: [], languages: [], genres: ["Drama"], tags: ["drama"] },
      { id: "anthology-series", name: "Anthology Series", type: "series", regions: [], languages: [], genres: [], tags: ["anthology"] },
      { id: "limited-series", name: "Limited Series", type: "series", regions: [], languages: [], genres: [], tags: ["limited-series"] },
    ],
  },
  {
    id: "animation-cartoons",
    name: "Animation and Cartoons",
    description: "Western cartoons, animated TV series, adult and kids animation, CGI, stop-motion, and anime-inspired works.",
    canonicalTypes: ["movie", "series"],
    defaultProviders: ["cinemeta", "tvmaze", "wikidata"],
    subcategories: [
      { id: "cartoons", name: "Cartoons", type: "series", regions: [], languages: [], genres: ["Animation"], tags: ["cartoon"] },
      { id: "animated-tv-series", name: "Animated TV Series", type: "series", regions: [], languages: [], genres: ["Animation"], tags: ["animated-series"] },
      { id: "western-animation", name: "Western Animation", type: "series", regions: ["US", "GB", "FR", "CA"], languages: ["en", "fr"], genres: ["Animation"], tags: ["western-animation"] },
      { id: "adult-animation", name: "Adult Animation", type: "series", regions: [], languages: [], genres: ["Animation", "Comedy"], tags: ["adult-animation"] },
      { id: "kids-animation", name: "Kids' Animation", type: "series", regions: [], languages: [], genres: ["Animation", "Family"], tags: ["kids-animation"] },
      { id: "animated-shorts", name: "Animated Shorts", type: "movie", regions: [], languages: [], genres: ["Animation", "Short"], tags: ["animated-short"] },
      { id: "cgi-animation", name: "CGI Animation", type: "movie", regions: [], languages: [], genres: ["Animation"], tags: ["cgi", "3d-animation"] },
      { id: "stop-motion-animation", name: "Stop-Motion Animation", type: "movie", regions: [], languages: [], genres: ["Animation"], tags: ["stop-motion"] },
      { id: "anime-inspired-animation", name: "Anime-Inspired Animation", type: "series", regions: [], languages: [], genres: ["Animation", "Action"], tags: ["anime-inspired"] },
    ],
  },
  {
    id: "anime",
    name: "Anime",
    description: "Japanese animation including TV series, movies, OVAs, ONAs, specials, shorts, and music videos.",
    canonicalTypes: ["anime"],
    defaultProviders: ["anilist", "cinemeta", "wikidata"],
    subcategories: [
      { id: "anime-tv", name: "Anime TV Series", type: "anime", format: "TV", regions: ["JP"], languages: ["ja"], genres: ["Anime"], tags: ["anime", "tv"] },
      { id: "anime-movies", name: "Anime Movies", type: "anime", format: "MOVIE", regions: ["JP"], languages: ["ja"], genres: ["Anime"], tags: ["anime", "movie"] },
      { id: "ova", name: "OVA", type: "anime", format: "OVA", regions: ["JP"], languages: ["ja"], genres: ["Anime"], tags: ["anime", "ova"] },
      { id: "ona", name: "ONA", type: "anime", format: "ONA", regions: ["JP"], languages: ["ja"], genres: ["Anime"], tags: ["anime", "ona"] },
      { id: "anime-specials", name: "Anime Specials", type: "anime", format: "SPECIAL", regions: ["JP"], languages: ["ja"], genres: ["Anime"], tags: ["anime", "special"] },
      { id: "anime-shorts", name: "Anime Shorts", type: "anime", format: "TV_SHORT", regions: ["JP"], languages: ["ja"], genres: ["Anime"], tags: ["anime", "short"] },
      { id: "anime-music-videos", name: "Anime Music Videos", type: "anime", format: "MUSIC", regions: ["JP"], languages: ["ja"], genres: ["Anime", "Music"], tags: ["anime", "music"] },
    ],
  },
  {
    id: "documentaries",
    name: "Documentaries and Factual Content",
    description: "Non-fiction films and series covering nature, science, history, true crime, biography, space, business, sports, and food.",
    canonicalTypes: ["movie", "series"],
    defaultProviders: ["cinemeta", "tvmaze", "wikidata", "wikipedia"],
    subcategories: [
      { id: "nature-wildlife", name: "Nature and Wildlife", type: "series", regions: [], languages: [], genres: ["Documentary"], tags: ["nature", "wildlife"] },
      { id: "science-technology", name: "Science and Technology", type: "series", regions: [], languages: [], genres: ["Documentary"], tags: ["science", "technology"] },
      { id: "history", name: "History", type: "series", regions: [], languages: [], genres: ["Documentary", "History"], tags: ["history"] },
      { id: "true-crime", name: "True Crime", type: "series", regions: [], languages: [], genres: ["Documentary", "Crime"], tags: ["true-crime"] },
      { id: "biography", name: "Biography", type: "movie", regions: [], languages: [], genres: ["Documentary", "Biography"], tags: ["biography"] },
      { id: "travel-exploration", name: "Travel and Exploration", type: "series", regions: [], languages: [], genres: ["Documentary"], tags: ["travel"] },
      { id: "space-astronomy", name: "Space and Astronomy", type: "series", regions: [], languages: [], genres: ["Documentary"], tags: ["space", "astronomy"] },
      { id: "business-finance", name: "Business and Finance", type: "movie", regions: [], languages: [], genres: ["Documentary"], tags: ["business", "finance"] },
      { id: "sports-documentaries", name: "Sports Documentaries", type: "movie", regions: [], languages: [], genres: ["Documentary", "Sport"], tags: ["sports-documentary"] },
      { id: "food-cooking", name: "Food and Cooking", type: "series", regions: [], languages: [], genres: ["Documentary"], tags: ["food", "cooking"] },
    ],
  },
  {
    id: "online-video",
    name: "Online Video Content",
    description: "YouTube channel feeds, creator profiles, podcasts, educational videos, interviews, vlogs, and open-archive videos.",
    canonicalTypes: ["video", "series"],
    defaultProviders: ["youtube-rss", "wikidata", "itunes", "internet-archive", "tvmaze"],
    subcategories: [
      { id: "youtube-videos", name: "YouTube Videos", type: "video", regions: [], languages: [], genres: [], tags: ["youtube"] },
      { id: "web-exclusive-shows", name: "Web-Exclusive Shows", type: "series", regions: [], languages: [], genres: [], tags: ["web-show"] },
      { id: "creator-videos", name: "Creator Videos", type: "video", regions: [], languages: [], genres: [], tags: ["creator"], hints: { wikidataCreator: true } },
      { id: "video-podcasts", name: "Video Podcasts", type: "video", regions: [], languages: [], genres: ["Podcast"], tags: ["podcast"], hints: { itunesMedia: "podcast" } },
      { id: "educational-videos", name: "Educational Videos", type: "video", regions: [], languages: [], genres: ["Educational"], tags: ["educational"], hints: { archiveSubject: "education" } },
      { id: "interviews", name: "Interviews", type: "video", regions: [], languages: [], genres: [], tags: ["interview"], hints: { archiveSubject: "interview" } },
      { id: "vlogs", name: "Vlogs", type: "video", regions: [], languages: [], genres: [], tags: ["vlog"] },
      { id: "online-standup-comedy", name: "Stand-Up Comedy", type: "video", regions: [], languages: [], genres: ["Comedy"], tags: ["stand-up"], hints: { archiveSubject: "comedy" } },
      { id: "short-form-videos", name: "Short-Form Videos", type: "video", regions: [], languages: [], genres: ["Short"], tags: ["short-form"] },
    ],
  },
  {
    id: "live-entertainment",
    name: "Live Entertainment",
    description: "Concerts, music festivals, live comedy, theatre, dance, award shows, live events, and sports/esports broadcasts.",
    canonicalTypes: ["music", "sports", "movie", "series", "live"],
    defaultProviders: ["musicbrainz", "internet-archive", "cinemeta", "tvmaze", "jolpica", "openligadb", "espn-public", "opendota", "iptv-org"],
    subcategories: [
      { id: "concerts", name: "Concerts", type: "music", regions: [], languages: [], genres: ["Music"], tags: ["concert", "live"], hints: { mbKind: "event", archiveSubject: "concert" } },
      { id: "music-festivals", name: "Music Festivals", type: "music", regions: [], languages: [], genres: ["Music"], tags: ["festival", "live"], hints: { mbKind: "event" } },
      { id: "live-comedy", name: "Live Comedy", type: "movie", regions: [], languages: [], genres: ["Comedy"], tags: ["live-comedy"] },
      { id: "theatre", name: "Theatre", type: "movie", regions: [], languages: [], genres: ["Drama"], tags: ["theatre"], hints: { archiveSubject: "theatre" } },
      { id: "dance-performances", name: "Dance Performances", type: "movie", regions: [], languages: [], genres: ["Music"], tags: ["dance"] },
      { id: "award-shows", name: "Award Shows", type: "series", regions: [], languages: [], genres: [], tags: ["award-show"] },
      { id: "live-events", name: "Live Events", type: "live", regions: [], languages: [], genres: [], tags: ["live-event"] },
      { id: "esports-broadcasts", name: "Esports Broadcasts", type: "sports", format: "esports", regions: [], languages: [], genres: ["Esports"], tags: ["esports"] },
      { id: "sports-broadcasts", name: "Sports Broadcasts", type: "sports", regions: [], languages: [], genres: ["Sport"], tags: ["sports-broadcast"] },
    ],
  },
  {
    id: "kids-family",
    name: "Kids and Family",
    description: "Kids' TV shows, nursery rhymes, educational cartoons, preschool shows, family movies, and children's documentaries.",
    canonicalTypes: ["movie", "series"],
    defaultProviders: ["cinemeta", "tvmaze", "youtube-rss"],
    subcategories: [
      { id: "kids-tv-shows", name: "Kids' TV Shows", type: "series", regions: [], languages: [], genres: ["Family", "Animation"], tags: ["kids"] },
      { id: "nursery-rhymes", name: "Nursery Rhymes", type: "video", regions: [], languages: [], genres: ["Family", "Music"], tags: ["nursery-rhymes"] },
      { id: "educational-cartoons", name: "Educational Cartoons", type: "series", regions: [], languages: [], genres: ["Animation", "Family"], tags: ["educational", "cartoon"] },
      { id: "preschool-shows", name: "Preschool Shows", type: "series", regions: [], languages: [], genres: ["Family"], tags: ["preschool"] },
      { id: "family-movies", name: "Family Movies", type: "movie", regions: [], languages: [], genres: ["Family"], tags: ["family"] },
      { id: "childrens-documentaries", name: "Children's Documentaries", type: "movie", regions: [], languages: [], genres: ["Documentary", "Family"], tags: ["kids-documentary"] },
    ],
  },
  {
    id: "other-entertainment",
    name: "Other Entertainment",
    description: "Stand-up specials, musicals, theatre recordings, K/C/J/Turkish dramas, Indian daily serials, wrestling, and reality competitions.",
    canonicalTypes: ["movie", "series"],
    defaultProviders: ["cinemeta", "tvmaze", "wikidata"],
    subcategories: [
      { id: "stand-up-specials", name: "Stand-Up Specials", type: "movie", regions: [], languages: [], genres: ["Comedy"], tags: ["stand-up-special"] },
      { id: "musicals", name: "Musicals", type: "movie", regions: [], languages: [], genres: ["Musical"], tags: ["musical"] },
      { id: "theatre-recordings", name: "Theatre Recordings", type: "movie", regions: [], languages: [], genres: ["Drama"], tags: ["theatre-recording"] },
      { id: "k-dramas", name: "K-Dramas", type: "series", regions: ["KR"], languages: ["ko"], genres: ["Drama"], tags: ["k-drama", "korean"] },
      { id: "c-dramas", name: "C-Dramas", type: "series", regions: ["CN"], languages: ["zh"], genres: ["Drama"], tags: ["c-drama", "chinese"] },
      { id: "j-dramas", name: "J-Dramas", type: "series", regions: ["JP"], languages: ["ja"], genres: ["Drama"], tags: ["j-drama", "japanese"] },
      { id: "turkish-dramas", name: "Turkish Dramas", type: "series", regions: ["TR"], languages: ["tr"], genres: ["Drama"], tags: ["turkish-drama"] },
      { id: "indian-daily-serials", name: "Indian Daily Serials", type: "series", regions: ["IN"], languages: ["hi", "ta", "te"], genres: ["Drama"], tags: ["indian-serial"] },
      { id: "wrestling-entertainment", name: "Wrestling Entertainment", type: "series", regions: [], languages: [], genres: ["Sport"], tags: ["wrestling"] },
      { id: "reality-competitions", name: "Reality Competitions", type: "series", regions: [], languages: [], genres: ["Reality-TV", "Game-Show"], tags: ["reality-competition"] },
    ],
  },
  {
    id: "music",
    name: "Music",
    description: "Artists, bands, albums, singles, tracks, music videos, music genres, concerts, festivals, and setlists (setlists unavailable without API key).",
    canonicalTypes: ["music"],
    defaultProviders: ["musicbrainz", "itunes", "internet-archive", "wikidata", "wikipedia"],
    subcategories: [
      { id: "artists", name: "Artists", type: "music", format: "artist", regions: [], languages: [], genres: [], tags: ["artist"], hints: { mbKind: "artist" } },
      { id: "bands", name: "Bands", type: "music", format: "group", regions: [], languages: [], genres: [], tags: ["band"], hints: { mbKind: "artist" } },
      { id: "albums", name: "Albums", type: "music", format: "album", regions: [], languages: [], genres: [], tags: ["album"], hints: { mbKind: "album" } },
      { id: "singles", name: "Singles", type: "music", format: "single", regions: [], languages: [], genres: [], tags: ["single"], hints: { mbKind: "single" } },
      { id: "tracks", name: "Tracks", type: "music", format: "track", regions: [], languages: [], genres: [], tags: ["track"], hints: { mbKind: "track" } },
      { id: "music-videos", name: "Music Videos", type: "music", format: "music-video", regions: [], languages: [], genres: [], tags: ["music-video"], hints: { itunesMedia: "musicVideo" } },
      { id: "music-genres", name: "Music Genres", type: "music", format: "genre", regions: [], languages: [], genres: [], tags: ["genre"] },
    ],
  },
  {
    id: "books-literature",
    name: "Books and Literature",
    description: "Books, authors, audiobooks, e-books, comics, and graphic novels.",
    canonicalTypes: ["book"],
    defaultProviders: ["openlibrary", "gutendex", "librivox", "itunes", "wikidata", "wikipedia"],
    subcategories: [
      { id: "books", name: "Books", type: "book", format: "book", regions: [], languages: [], genres: [], tags: ["book"] },
      { id: "authors", name: "Authors", type: "person", format: "author", regions: [], languages: [], genres: [], tags: ["author"] },
      { id: "audiobooks", name: "Audiobooks", type: "book", format: "audiobook", regions: [], languages: [], genres: [], tags: ["audiobook"], hints: { itunesMedia: "audiobook", librivox: true } },
      { id: "ebooks", name: "E-Books", type: "book", format: "ebook", regions: [], languages: [], genres: [], tags: ["ebook", "public-domain"] },
      { id: "comics", name: "Comics", type: "book", format: "comic", regions: [], languages: [], genres: ["Comics"], tags: ["comic"], hints: { olSubject: "comics" } },
      { id: "graphic-novels", name: "Graphic Novels", type: "book", format: "graphic-novel", regions: [], languages: [], genres: ["Graphic Novel"], tags: ["graphic-novel"], hints: { olSubject: "graphic novels" } },
    ],
  },
  {
    id: "asian-media",
    name: "Asian and Japanese Media",
    description: "Manga, manhwa, manhua, webtoons, light novels, and visual novels.",
    canonicalTypes: ["manga"],
    defaultProviders: ["mangadex", "anilist", "wikidata"],
    subcategories: [
      { id: "manga", name: "Manga", type: "manga", format: "MANGA", regions: ["JP"], languages: ["ja"], genres: [], tags: ["manga"] },
      { id: "manhwa", name: "Manhwa", type: "manga", format: "MANHWA", regions: ["KR"], languages: ["ko"], genres: [], tags: ["manhwa"] },
      { id: "manhua", name: "Manhua", type: "manga", format: "MANHUA", regions: ["CN"], languages: ["zh"], genres: [], tags: ["manhua"] },
      { id: "webtoons", name: "Webtoons", type: "manga", format: "WEBTOON", regions: ["KR"], languages: ["ko"], genres: [], tags: ["webtoon"] },
      { id: "light-novels", name: "Light Novels", type: "manga", format: "NOVEL", regions: ["JP"], languages: ["ja"], genres: [], tags: ["light-novel"] },
      { id: "visual-novels", name: "Visual Novels", type: "manga", format: "VISUAL_NOVEL", regions: [], languages: [], genres: [], tags: ["visual-novel"], hints: { vndb: true } },
    ],
  },
  {
    id: "vtubers-creators",
    name: "VTubers and Creators",
    description: "Creator profiles, VTuber profiles, agencies, channels, live streams, videos, and clips.",
    canonicalTypes: ["vtuber", "video"],
    defaultProviders: ["holodex", "youtube-rss", "wikidata"],
    subcategories: [
      { id: "vtuber-profiles", name: "VTuber Profiles", type: "vtuber", regions: [], languages: [], genres: [], tags: ["vtuber"] },
      { id: "creator-profiles", name: "Creator Profiles", type: "vtuber", regions: [], languages: [], genres: [], tags: ["creator"] },
      { id: "agencies", name: "Agencies", type: "vtuber", regions: [], languages: [], genres: [], tags: ["agency"] },
      { id: "channels", name: "Channels", type: "vtuber", regions: [], languages: [], genres: [], tags: ["channel"] },
      { id: "live-streams", name: "Live Streams", type: "vtuber", regions: [], languages: [], genres: [], tags: ["livestream"] },
      { id: "clips", name: "Clips", type: "vtuber", regions: [], languages: [], genres: [], tags: ["clip"] },
    ],
  },
  {
    id: "sports",
    name: "Sports Entertainment",
    description: "Sports events, esports, cricket, basketball, tennis, Formula 1, football, fixtures, results, and standings.",
    canonicalTypes: ["sports"],
    defaultProviders: ["jolpica", "openligadb", "espn-public", "opendota", "wikidata"],
    subcategories: [
      { id: "formula-1", name: "Formula 1", type: "sports", format: "f1", regions: [], languages: [], genres: ["Motorsport"], tags: ["f1", "formula-1"] },
      { id: "football", name: "Football", type: "sports", format: "football", regions: [], languages: [], genres: ["Football"], tags: ["football", "soccer"] },
      { id: "cricket", name: "Cricket", type: "sports", format: "cricket", regions: [], languages: [], genres: ["Cricket"], tags: ["cricket"], hints: { espnSport: "cricket" } },
      { id: "basketball", name: "Basketball", type: "sports", format: "basketball", regions: [], languages: [], genres: ["Basketball"], tags: ["basketball", "nba"], hints: { espnSport: "basketball" } },
      { id: "tennis", name: "Tennis", type: "sports", format: "tennis", regions: [], languages: [], genres: ["Tennis"], tags: ["tennis"], hints: { espnSport: "tennis" } },
      { id: "esports", name: "Esports", type: "sports", format: "esports", regions: [], languages: [], genres: ["Esports"], tags: ["esports"], hints: { opendota: true } },
      { id: "leagues", name: "Leagues and Competitions", type: "sports", format: "league", regions: [], languages: [], genres: [], tags: ["league"] },
      { id: "fixtures-results", name: "Fixtures and Results", type: "sports", format: "fixture", regions: [], languages: [], genres: [], tags: ["fixtures", "results"] },
      { id: "standings", name: "Standings", type: "sports", format: "standings", regions: [], languages: [], genres: [], tags: ["standings"] },
    ],
  },
  {
    id: "live-channels-radio",
    name: "Live Channels and Radio",
    description: "Public television channel directories, radio stations, and metadata (not hosted video streams).",
    canonicalTypes: ["live"],
    defaultProviders: ["iptv-org", "radiobrowser"],
    subcategories: [
      { id: "tv-channels", name: "Television Channels", type: "live", format: "tv-channel", regions: [], languages: [], genres: [], tags: ["tv-channel"] },
      { id: "radio-stations", name: "Radio Stations", type: "live", format: "radio", regions: [], languages: [], genres: [], tags: ["radio"] },
      { id: "stream-directory", name: "Public Stream Directory", type: "live", format: "directory", regions: [], languages: [], genres: [], tags: ["directory"] },
    ],
  },
];

const CATEGORY_MAP = new Map(CATEGORY_TAXONOMY.map((cat) => [cat.id, cat]));
const SUBCATEGORY_MAP = new Map();
for (const cat of CATEGORY_TAXONOMY) {
  for (const sub of cat.subcategories) {
    SUBCATEGORY_MAP.set(sub.id, { category: cat, subcategory: sub });
  }
}

export function listCategories() {
  return CATEGORY_TAXONOMY.map((cat) => ({
    id: cat.id,
    name: cat.name,
    description: cat.description,
    canonicalTypes: cat.canonicalTypes,
    defaultProviders: cat.defaultProviders,
    subcategoryCount: cat.subcategories.length,
    subcategories: cat.subcategories,
  }));
}

export function findCategory(slug) {
  const key = String(slug || "").trim().toLowerCase();
  if (!key) return null;
  if (CATEGORY_MAP.has(key)) return { category: CATEGORY_MAP.get(key), subcategory: null };
  if (SUBCATEGORY_MAP.has(key)) return SUBCATEGORY_MAP.get(key);
  return null;
}

export function resolveCategoryFilter(categorySlug) {
  const match = findCategory(categorySlug);
  if (!match) return null;
  const { category, subcategory } = match;
  if (subcategory) {
    return {
      categoryId: category.id,
      subcategoryId: subcategory.id,
      type: subcategory.type,
      types: [subcategory.type],
      format: subcategory.format || null,
      regions: subcategory.regions || [],
      languages: subcategory.languages || [],
      genres: subcategory.genres || [],
      tags: subcategory.tags || [],
      hints: subcategory.hints || {},
      providers: category.defaultProviders,
    };
  }
  return {
    categoryId: category.id,
    subcategoryId: null,
    type: category.canonicalTypes[0] || null,
    types: category.canonicalTypes,
    format: null,
    regions: [],
    languages: [],
    genres: [],
    tags: [],
    hints: {},
    providers: category.defaultProviders,
  };
}
