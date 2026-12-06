# ADR-084: Scrapers Spiders Crawling, Parsing, and Pipeline Ordering Invariants

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `scrapers/spiders/1001tracklists_spider.py`
  - `scrapers/spiders/bbc_sounds_rave_forever_spider.py`
  - `scrapers/spiders/improved_search_strategies.py`
  - `scrapers/spiders/mixesdb_spider.py`
  - `scrapers/spiders/musicbrainz_spider.py`
  - `scrapers/spiders/reddit_monitor_spider.py`
  - `scrapers/spiders/setlistfm_spider.py`
  - `scrapers/spiders/stores/beatport_spider.py`
  - `scrapers/spiders/stores/discogs_spider.py`
  - `scrapers/spiders/stores/spotify_spider.py`
  - `scrapers/spiders/utils.py`

## Context

`scrapers/spiders` implements Scrapy spiders (with Playwright browser integration and PRAW API access) plus shared string-parsing helpers feeding the Bronze/Silver persistence pipeline. Several non-obvious rate-limit, timeout, item-ordering, and parsing invariants protect live scraping stability and downstream DB consistency.

## Decision

1. **Rate limits, container Playwright settings, and spider timeouts:**
   - `1001tracklists_spider.py`: conservative 90 s delay and AutoThrottle avoid CAPTCHA blocking; `CLOSESPIDER_TIMEOUT` closes cleanly ahead of `unified_scraper_api`'s 900 s hard timeout so pipelines flush; global Playwright launch options in `settings.py` enable headless Chromium in Docker; search requests use homepage POST form submission via callable `PageMethod` (`scrapy-playwright 0.0.48` ignores `playwright_page_coroutines`); never retry 404s or search pages.
   - `bbc_sounds_rave_forever_spider.py`: a shared Playwright context preserves authenticated cookies across requests.
   - `improved_search_strategies.py`: keep search seed lists modest so single runs do not trip upstream rate limits.
   - `mixesdb_spider.py`: retain Scrapy's built-in `self.logger`; split comma-separated `start_urls` only when `http` follows a comma so city-name URLs remain intact; guard non-text responses against brotli decompression errors; cap results to 5 per listing/search page (~75 s at 15 s delay).
   - `musicbrainz_spider.py`: strict 1 req/s rate limit complies with MusicBrainz API policy.
   - `reddit_monitor_spider.py`: dummy `start_urls` satisfy Scrapy's engine while sync PRAW fetches Reddit posts; cap comment tree expansion to avoid API abuse.
   - `setlistfm_spider.py`: conservative 2 s delay, 8-retry backoff, and reduced artist/year batch sizes prevent rate limiting; JSON rate-limit responses are hard limits (not retryable); preserve lowercase `m` alias for backwards-compatible imports; wrap track positions in a dict because legacy `TrackItem` rejects extra fields.
   - Store spiders: Beatport uses a 10 s delay respecting robots.txt spirit; Discogs uses a 1.2 s delay (<60 req/min), `ROBOTSTXT_OBEY = False`, and mandatory User-Agent; Spotify uses a 20 s delay (far below 180 req/min) and a 60 s token refresh buffer.
2. **Item yield ordering & Bronze/Silver pipeline invariants:**
   - Always yield the playlist/setlist item BEFORE track or adjacency items so persistence pipeline lookups find the parent playlist.
   - Both transition endpoints in track adjacency items must have a valid artist.
   - `mixesdb_spider.py`: restrict parsing to on-site MixesDB article URLs outside utility MediaWiki namespaces in both `parse()` and direct callbacks; skip zero-track pages completely; let `ValidationPipeline` filter generic playlist DJ names without dropping tracks; yield `SetlistTrackItem` as the sole Bronze track source (`source_url` required); retain cascading XPath selectors across MediaWiki versions (append only); extract `[Label - CatNum]` before artist/title parsing; preserve unidentified slots (`'Unknown Artist'`) so track positions have no gaps and match persistence defaults; set `remix_type` before `ValidationPipeline (100)` runs ahead of `EnrichmentPipeline (200)`.
   - `1001tracklists_spider.py`, `setlistfm_spider.py`, `beatport_spider.py`, `discogs_spider.py`: remix parsing is handled centrally by `enrichment_pipeline._parse_remix_info()`.
3. **Track string parsing (`scrapers/spiders/utils.py`):**
   - Normalize en/em dashes to plain hyphens before artist/title splitting.
   - Tracks with `is_remix=True` must set a valid `RemixType` or `TrackCreate` validation rejects them.
   - Ordered Table 1.1 extraction (mix version -> remixer -> mashup `vs.` -> featured -> primary artist/title) prevents `vs.` clauses in features from mis-classifying as mashups.
   - Skip unidentified `"ID - ID"` tracks instead of emitting `"Unknown Artist"` entries.

## Consequences

- Spiders keep explicit single-line `ADR-084` pointers guarding pipeline ordering, XPath fallback append-only rules, and anti-bot delays.
- Unfinished stubs (`1001tracklists` disabled login, `applemusic` dummy item, `discogs` missing `LabelItem`) are tracked in GitHub issues.
