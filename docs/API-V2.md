# StreamX API v2 — Complete Entertainment Reference

StreamX API `v2.0.0` expands the original keyless movie/TV API into a unified, multi-domain entertainment metadata API with **zero API keys, zero secrets, and zero paid subscriptions**.

All `v1` endpoints (`/health`, `/search`, `/meta/...`, `/scores/...`, `/credits/...`, `/person/...`, `/similar/...`, `/trending/...`, `/streaming/...`, `/tv/...`, `/anime/search`, `/images/...`, `/img/...`, `/cinemeta/...`) remain 100% intact.

---

## Testable Browser URLs

- Health: `https://api.streamx.qzz.io/v2/health`
- Categories: `https://api.streamx.qzz.io/v2/categories`
- K-Dramas subcategory: `https://api.streamx.qzz.io/v2/categories/k-dramas`
- Providers & live status: `https://api.streamx.qzz.io/v2/providers?check=1`
- Search anime: `https://api.streamx.qzz.io/v2/search?q=Naruto`
- Search TV series: `https://api.streamx.qzz.io/v2/search?q=Breaking%20Bad`
- Search movie: `https://api.streamx.qzz.io/v2/search?q=Interstellar`
- Search One Piece (anime): `https://api.streamx.qzz.io/v2/search?q=One%20Piece&type=anime`
- Search music: `https://api.streamx.qzz.io/v2/search?q=Daft%20Punk&type=music`
- Search books: `https://api.streamx.qzz.io/v2/search?q=Pride%20and%20Prejudice&type=book`
- Search manga: `https://api.streamx.qzz.io/v2/search?q=Berserk&type=manga`
- Movie details: `https://api.streamx.qzz.io/v2/movie/tt0133093`
- Series episodes: `https://api.streamx.qzz.io/v2/series/tt0903747/episodes?season=1`
- Streaming availability: `https://api.streamx.qzz.io/v2/movie/tt0133093/availability?country=US`
- Formula 1 race: `https://api.streamx.qzz.io/v2/sports/f1:2024:1`
- Live TV channel directory: `https://api.streamx.qzz.io/v2/live/channels?country=US`
- Live radio directory: `https://api.streamx.qzz.io/v2/live/radio?q=BBC`

---

## Supported Categories (`GET /v2/categories`)

1. `movies` — Hollywood, Bollywood, Regional Indian Cinema, International Cinema, Short Films, Independent Films, Documentaries, Animated Movies, Anime Movies, TV Movies
2. `tv-series` — TV Series, Web Series, Mini-Series, Sitcoms, Reality Shows, Talk Shows, Game Shows, Soap Operas, Drama Series, Anthology Series, Limited Series
3. `animation-cartoons` — Cartoons, Animated TV Series, Western Animation, Adult Animation, Kids' Animation, Animated Shorts, CGI Animation, Stop-Motion Animation, Anime-Inspired Animation
4. `anime` — Anime TV Series, Anime Movies, OVA, ONA, Anime Specials, Anime Shorts, Anime Music Videos
5. `documentaries` — Nature & Wildlife, Science & Technology, History, True Crime, Biography, Travel & Exploration, Space & Astronomy, Business & Finance, Sports Documentaries, Food & Cooking
6. `online-video` — YouTube Videos, Web-Exclusive Shows, Creator Videos, Video Podcasts, Educational Videos, Interviews, Vlogs, Stand-Up Comedy, Short-Form Videos
7. `live-entertainment` — Concerts, Music Festivals, Live Comedy, Theatre, Dance Performances, Award Shows, Live Events, Esports Broadcasts, Sports Broadcasts
8. `kids-family` — Kids' TV Shows, Nursery Rhymes, Educational Cartoons, Preschool Shows, Family Movies, Children's Documentaries
9. `other-entertainment` — Stand-Up Specials, Musicals, Theatre Recordings, K-Dramas, C-Dramas, J-Dramas, Turkish Dramas, Indian Daily Serials, Wrestling Entertainment, Reality Competitions
10. `music` — Artists, Bands, Albums, Singles, Tracks, Music Videos, Music Genres
11. `books-literature` — Books, Authors, Audiobooks, E-Books, Comics, Graphic Novels
12. `asian-media` — Manga, Manhwa, Manhua, Webtoons, Light Novels, Visual Novels
13. `vtubers-creators` — VTuber Profiles, Creator Profiles, Agencies, Channels, Live Streams, Clips
14. `sports` — Formula 1, Football, Esports, Leagues, Fixtures & Results, Standings
15. `live-channels-radio` — Television Channels, Radio Stations, Public Stream Directory

---

## Providers & Attribution

| Provider | Domains | Auth | License / Notes |
|---|---|---|---|
| Cinemeta | Movies, Series | None | Community Stremio metadata addon |
| TVmaze | TV Series, Reality, Schedules | None | CC BY-SA 4.0 (20 req / 10s) |
| AniList | Anime, Manga | None | Public GraphQL (90 req/min) |
| Wikidata | Facts, People, VTubers, Related | None | CC0 1.0 Public Domain |
| Wikipedia | Summaries, Biographies | None | CC BY-SA 4.0 |
| JustWatch | Streaming Availability | None | Public web offers |
| IMDb Suggestion | Movie/Series Autocomplete | None | Public suggestion JSON (HTML pages bot-blocked) |
| MusicBrainz | Artists, Albums, Tracks | None | CC0 (1 req/sec, User-Agent required) |
| MangaDex | Manga, Manhwa, Manhua, Chapters | None | Public API v5 (5 req/sec) |
| Open Library | Books, Authors | None | CC0 / Internet Archive |
| Gutendex | Public-Domain E-Books | None | MIT / Project Gutenberg |
| YouTube Public RSS | Channel Uploads | None | Public Atom RSS (`UC...` channel ID) |
| iptv-org | TV Channel Directory | None | Unlicense (metadata only; not hosted video) |
| Radio Browser | Radio Stations | None | Public Domain / Open Data |
| Jolpica F1 | Formula 1 | None | Open Ergast-compatible F1 API |
| OpenLigaDB | Football | None | Open community sports data (~60 req/min) |
| ESPN Public Scoreboard | Basketball (NBA), Cricket, Tennis | None | Undocumented public site JSON; live/recent scoreboards |
| OpenDota | Esports (Dota 2) | None | Public pro matches API (60 req/min) |
| Apple iTunes Search | Music, Music Videos, Podcasts, Audiobooks | None | Metadata & 30s/90s preview URLs only |
| LibriVox | Public-Domain Audiobooks | None | Public-domain LibriVox JSON feed |
| VNDB | Visual Novels | None | Public Kana v2 POST JSON API |
| Internet Archive | Concerts, Educational Videos, Open Archive | None | Public Advanced Search JSON API |
| Holodex | VTubers | **Disabled** | Requires `X-APIKEY`; disabled in keyless mode. VTubers use Wikidata + YouTube RSS. |

---

## Implementation Status Table

| Category / Domain | Status | Notes & Limitations |
|---|---|---|
| Movies (Hollywood, Indie, Docs, Animated, etc.) | **Fully implemented** | Cinemeta + IMDb Suggestion + Wikidata + Wikipedia + JustWatch; regional Indian/Bollywood relies on Cinemeta/IMDb title coverage |
| TV & Series (K/C/J/Turkish dramas, Reality, Talk, Game, Docs) | **Fully implemented** | Cinemeta + TVmaze (`/search/shows`, `/shows?page=`) with strict region/language/genre filtering |
| Animation & Cartoons | **Fully implemented** | Cinemeta + TVmaze with `Animation` genre & format filtering |
| Anime (TV, Movie, OVA, ONA, Special, Short, Music) | **Fully implemented** | AniList GraphQL with `format` filtering |
| Books & E-Books (Books, Authors, Comics, Graphic Novels) | **Fully implemented** | Open Library (with subject filtering) + Gutendex |
| Audiobooks | **Fully implemented** | LibriVox (public domain) + Apple iTunes Search (`media=audiobook`) |
| Asian Media (Manga, Manhwa, Manhua, Webtoons, Light Novels) | **Fully implemented** | MangaDex (`originalLanguage`) + AniList (`countryOfOrigin`, `format=NOVEL`) |
| Visual Novels | **Fully implemented** | VNDB Kana v2 (`POST /kana/vn`) |
| Music (Artists, Bands, Albums, Singles, Tracks, Music Videos) | **Fully implemented** | MusicBrainz + Apple iTunes Search (`music`, `musicVideo`) |
| Concerts & Music Festivals | **Fully implemented** | MusicBrainz `/ws/2/event` + Internet Archive `etree` |
| Setlists | **Unavailable without credentials** | Setlist.fm requires `x-api-key`; no keyless setlist API integrated |
| Podcasts & Video Podcasts | **Fully implemented** | Apple iTunes Search (`media=podcast`, metadata & RSS feed URLs) |
| Online Video (YouTube RSS, Creator Profiles, Educational/Archive) | **Partially implemented** | YouTube RSS works by `UC...` channel ID + Wikidata creator discovery + Internet Archive; global YouTube keyword search requires a YouTube Data API v3 key |
| VTubers & Creators | **Partially implemented** | Keyless via Wikidata (`P106 wd:Q58074754`) + YouTube RSS; Holodex API v2 is disabled because it requires `X-APIKEY` |
| Sports: Formula 1 & Football | **Fully implemented** | Jolpica F1 + OpenLigaDB |
| Sports: Basketball, Cricket, Tennis, Esports (Dota 2) | **Partially implemented** | ESPN public scoreboards (live/recent) + OpenDota pro matches; historical/player-level stats and LoL/Valorant require developer API keys |
| Wrestling Entertainment | **Not implemented** | No reliable keyless wrestling schedule/results API verified; wrestling TV shows appear via TVmaze/Cinemeta |
| Live TV & Radio Directories | **Fully implemented** | `iptv-org` + Radio Browser (directory metadata & public stream URLs only, not hosted video) |

---

## Error Reference

| Status | Meaning |
|---|---|
| `400` | Missing or invalid query/path parameter |
| `404` | Resource, category, or provider not found |
| `405` | HTTP method not allowed (only `GET`, `HEAD`, `OPTIONS` supported) |
| `429` | Client rate limit exceeded (120 req/min per IP) |
| `502` | Upstream metadata provider unreachable or returned an error |
