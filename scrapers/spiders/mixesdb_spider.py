"""
Enhanced MixesDB Spider for Comprehensive Music Data Collection
Focuses on underground electronic music with complete metadata extraction
"""
import scrapy
import re
import json
import logging
import os
import hashlib
from typing import Dict
from datetime import datetime
from urllib.parse import quote, unquote, urlparse
import redis
import requests
from urllib import robotparser
from scrapy.exceptions import CloseSpider

try:
    from ..items import (
        EnhancedArtistItem,
        EnhancedTrackItem,
        EnhancedSetlistItem,
        EnhancedTrackArtistItem,
        EnhancedSetlistTrackItem,
        EnhancedTrackAdjacencyItem,
        PlaylistItem
    )
    from .utils import parse_track_string
    from ..track_id_generator import generate_track_id, generate_track_id_from_parsed
except ImportError:
    import sys
    import os
    sys.path.append(os.path.dirname(os.path.dirname(__file__)))
    from items import (
        EnhancedArtistItem,
        EnhancedTrackItem,
        EnhancedSetlistItem,
        EnhancedTrackArtistItem,
        EnhancedSetlistTrackItem,
        EnhancedTrackAdjacencyItem,
        PlaylistItem
    )
    from spiders.utils import parse_track_string
    from track_id_generator import generate_track_id, generate_track_id_from_parsed


class MixesdbSpider(scrapy.Spider):
    name = 'mixesdb'
    allowed_domains = ['mixesdb.com']

    download_delay = 15.0
    randomize_download_delay = 0.3

    custom_settings = {
        'DOWNLOAD_DELAY': 15.0,
        'RANDOMIZE_DOWNLOAD_DELAY': 0.3,
        'CONCURRENT_REQUESTS': 1,
        'CONCURRENT_REQUESTS_PER_DOMAIN': 1,
        'AUTOTHROTTLE_ENABLED': True,
        'AUTOTHROTTLE_START_DELAY': 15,
        'AUTOTHROTTLE_MAX_DELAY': 60,
        'AUTOTHROTTLE_TARGET_CONCURRENCY': 0.2,
        'RETRY_TIMES': 3,
        'DOWNLOAD_TIMEOUT': 30,
        'ITEM_PIPELINES': {
            'pipelines.raw_data_storage_pipeline.RawDataStoragePipeline': 50,
            'pipelines.validation_pipeline.ValidationPipeline': 100,
            'pipelines.enrichment_pipeline.EnrichmentPipeline': 200,
            'pipelines.api_enrichment_pipeline.APIEnrichmentPipeline': 250,
            'pipelines.persistence_pipeline.PersistencePipeline': 300,
        }
    }

    def __init__(self, search_artists=None, start_urls=None, search_query=None, *args, **kwargs):
        force_run_arg = kwargs.pop('force_run', None)
        super().__init__(*args, **kwargs)
        # See ADR-084: keep Scrapy built-in self.logger instead of reassigning

        self.target_artists = search_artists or self.load_target_artists()
        self.redis_client = None
        self.redis_prefix = os.getenv('SCRAPER_STATE_PREFIX_MIXESDB', 'scraped:setlists:mixesdb')
        self.source_ttl_seconds = int(os.getenv('SCRAPER_SOURCE_TTL_DAYS', '30')) * 86400
        self.processed_mix_urls = set()
        self.run_ttl_seconds = int(os.getenv('SCRAPER_RUN_TTL_HOURS', '24')) * 3600
        self.last_run_key = None
        self.force_run = (
            force_run_arg
            if force_run_arg is not None
            else os.getenv('SCRAPER_FORCE_RUN', '0').lower() in ('1', 'true', 'yes')
        )

        self.initialize_state_store()
        self.apply_robots_policy()

        if start_urls:
            # See ADR-084: split start_urls on comma only before http so single URLs with commas stay intact
            if isinstance(start_urls, str):
                if ', http' in start_urls or ',http' in start_urls:
                    self.start_urls = [url.strip() for url in start_urls.split(',')]
                else:
                    self.start_urls = [start_urls.strip()]
            else:
                self.start_urls = start_urls
            self.logger.info(f"Using provided start_urls: {self.start_urls}")
        elif search_query:
            self.force_run = True
            from urllib.parse import quote
            from .utils import parse_track_string
            parsed = parse_track_string(search_query)
            artist_candidate = (parsed.get('primary_artists') or [None])[0] if parsed else None
            track_candidate = (parsed.get('track_name') or '').strip() if parsed else ''
            if not artist_candidate:
                parts = search_query.split()
                if parts:
                    artist_candidate = parts[0]

            urls = []
            if artist_candidate and track_candidate:
                srsearch = f'"{artist_candidate}" "{track_candidate}"'
                urls.append(f"https://www.mixesdb.com/w/api.php?action=query&list=search&srsearch={quote(srsearch)}&format=json&srlimit=10")
            elif search_query:
                urls.append(f"https://www.mixesdb.com/w/api.php?action=query&list=search&srsearch={quote(search_query)}&format=json&srlimit=10")

            if artist_candidate:
                cat_name = quote(artist_candidate.replace(' ', '_'))
                urls.append(f"https://www.mixesdb.com/w/Category:{cat_name}")
                urls.append(f"https://www.mixesdb.com/w/index.php?search={quote(artist_candidate)}")
            urls.append(f"https://www.mixesdb.com/w/index.php?search={quote(search_query)}")
            urls.append(f"https://www.mixesdb.com/w/index.php?title=Special:Search&search={quote(search_query)}")
            self.start_urls = list(dict.fromkeys(urls))
            self.logger.info(f"Using search query: {search_query} -> {self.start_urls}")
        else:
            self.start_urls = self.generate_search_urls()

    def load_target_artists(self):
        """Load prioritized artists from the shared target track list."""
        target_file = os.path.join(
            os.path.dirname(os.path.dirname(__file__)),
            'target_tracks_for_scraping.json'
        )

        artist_set = set()

        try:
            if os.path.exists(target_file):
                with open(target_file, 'r') as f:
                    target_data = json.load(f)

                for section in ('priority_tracks', 'all_tracks'):
                    for track in target_data.get('scraper_targets', {}).get(section, []):
                        primary = track.get('primary_artist')
                        if primary:
                            artist_set.add(primary)
                        for artist in track.get('artists', []) or []:
                            artist_set.add(artist)

            if not artist_set:
                raise ValueError("No artists loaded from target list")

            return sorted(artist_set)

        except Exception as exc:
            self.logger.warning(
                "Falling back to default MixesDB artist list: %s",
                exc
            )
            return [
                'FISHER', 'Chris Lake', 'Dom Dolla', 'John Summit', 'James Hype',
                'Patrick Topping', 'Michael Bibi', 'Cloonee', 'Wade',
                'Anyma', 'Artbat', 'Tale of Us', 'Adriatique', 'Kevin de Vries',
                'Massano', 'Mathame', 'Innellea', 'Stephan Bodzin',
                'Fred again..', 'Four Tet', 'Bicep', 'Overmono', 'Ross From Friends',
                'Alok', 'Vintage Culture', 'Meduza', 'Tiësto', 'David Guetta',
                'Swedish House Mafia', 'Calvin Harris', 'Martin Garrix', 'Skrillex'
            ]

    def initialize_state_store(self):
        host = os.getenv('SCRAPER_STATE_REDIS_HOST', os.getenv('REDIS_HOST', 'localhost'))
        port = int(os.getenv('SCRAPER_STATE_REDIS_PORT', os.getenv('REDIS_PORT', 6379)))
        db = int(os.getenv('SCRAPER_STATE_REDIS_DB', os.getenv('REDIS_DB', 0)))
        password = os.getenv('SCRAPER_STATE_REDIS_PASSWORD', os.getenv('REDIS_PASSWORD', None))

        try:
            client = redis.Redis(host=host, port=port, db=db, password=password, decode_responses=True, socket_timeout=2)
            client.ping()
            self.redis_client = client
            self.logger.info(
                "Using Redis state store at %s:%s db %s for MixesDB dedupe",
                host,
                port,
                db
            )
            self.enforce_run_quota()
        except Exception as exc:
            self.redis_client = None
            self.logger.warning("Redis state store unavailable for MixesDB (%s)", exc)

    def enforce_run_quota(self):
        if not self.redis_client:
            return
        self.last_run_key = f"{self.redis_prefix}:last_run"
        if self.force_run:
            return
        last_run = self.redis_client.get(self.last_run_key)
        if last_run:
            self.logger.warning("Daily quota already used for MixesDB (last run at %s)", last_run)
            raise CloseSpider('daily_quota_reached')

    def apply_robots_policy(self):
        robots_url = os.getenv('MIXESDB_ROBOTS_URL', 'https://www.mixesdb.com/robots.txt')
        user_agent = self.custom_settings.get('USER_AGENT', 'Mozilla/5.0')
        parser = robotparser.RobotFileParser()

        try:
            response = requests.get(robots_url, timeout=5)
            if response.status_code != 200:
                self.logger.debug("MixesDB robots.txt returned status %s", response.status_code)
                return
            parser.parse(response.text.splitlines())
            delay = parser.crawl_delay(user_agent) or parser.crawl_delay('*')
            if delay:
                delay = float(delay)
                current_delay = self.custom_settings.get('DOWNLOAD_DELAY', self.download_delay)
                if delay > current_delay:
                    self.download_delay = delay
                    self.custom_settings['DOWNLOAD_DELAY'] = delay
                    self.logger.info("Applied MixesDB robots.txt crawl-delay of %s seconds", delay)
        except Exception as exc:
            self.logger.debug("Failed to apply MixesDB robots policy: %s", exc)

    def generate_search_urls(self):
        """Generate search URLs using improved strategies"""
        search_urls = []
        base_url = "https://www.mixesdb.com/db/index.php"

        from .improved_search_strategies import get_mixesdb_searches
        search_items = get_mixesdb_searches()

        for item in search_items:
            search_urls.append(item['url'])

        rotation_batch = self._select_artist_batch()

        for artist in rotation_batch:
            search_query = quote(artist)
            search_urls.append(f"{base_url}?title=Special%3ASearch&search={search_query}")

        search_urls.extend([
            'https://www.mixesdb.com/db/index.php/Category:2023',
            'https://www.mixesdb.com/db/index.php/Category:2024',
            'https://www.mixesdb.com/db/index.php/Category:2025',
            'https://www.mixesdb.com/db/index.php/Category:Tech_House',
            'https://www.mixesdb.com/db/index.php/Category:Melodic_Techno',
            'https://www.mixesdb.com/db/index.php/Special:RecentChanges',
        ])

        search_urls = list(dict.fromkeys(search_urls))

        total_urls = len(search_urls)
        if total_urls == 0:
            return []

        batch_size = int(os.getenv('MIXESDB_URL_BATCH_SIZE', 50))
        rotation_seed_raw = os.getenv('MIXESDB_URL_ROTATION')

        if rotation_seed_raw is not None:
            try:
                rotation_seed = int(rotation_seed_raw)
            except ValueError:
                self.logger.warning(
                    "Invalid MIXESDB_URL_ROTATION value '%s'; defaulting to date-based rotation",
                    rotation_seed_raw
                )
                rotation_seed = datetime.utcnow().toordinal()
        else:
            rotation_seed = datetime.utcnow().toordinal()

        start_index = (rotation_seed * batch_size) % total_urls
        window = min(batch_size, total_urls)
        selected_urls = []

        for i in range(window):
            idx = (start_index + i) % total_urls
            selected_urls.append(search_urls[idx])

        self.logger.info(
            "Selected %s MixesDB search URLs (offset %s of %s total)",
            len(selected_urls),
            start_index,
            total_urls
        )

        return selected_urls

    def _select_artist_batch(self):
        """Return a rotating subset of target artists for focused searches."""
        total_artists = len(self.target_artists)
        if total_artists == 0:
            return []

        batch_size = int(os.getenv('MIXESDB_ARTIST_BATCH_SIZE', 20))
        rotation_seed_raw = os.getenv('MIXESDB_ARTIST_ROTATION')

        if rotation_seed_raw is not None:
            try:
                rotation_seed = int(rotation_seed_raw)
            except ValueError:
                self.logger.warning(
                    "Invalid MIXESDB_ARTIST_ROTATION value '%s'; defaulting to date-based rotation",
                    rotation_seed_raw
                )
                rotation_seed = datetime.utcnow().toordinal()
        else:
            rotation_seed = datetime.utcnow().toordinal()

        start_index = (rotation_seed * batch_size) % total_artists
        window = min(batch_size, total_artists)
        selected = []

        for i in range(window):
            idx = (start_index + i) % total_artists
            selected.append(self.target_artists[idx])

        return selected

    def parse(self, response):
        """Parse MixesDB pages with enhanced data extraction"""
        # See ADR-084: guard against brotli decompression failures on non-text responses
        try:
            _ = response.text
        except Exception as e:
            self.logger.warning(f"Response encoding error for {response.url}: {e}")
            self.logger.warning(f"Content-Encoding: {response.headers.get('Content-Encoding', b'none').decode()}")
            return

        if 'api.php' in response.url:
            yield from self.parse_api_search_results(response)
            return

        if 'Special:Search' in response.url or 'search=' in response.url:
            yield from self.parse_search_results(response)
            return

        if 'Category:' in response.url:
            yield from self.parse_category_page(response)
            return

        if 'RecentChanges' in response.url:
            yield from self.parse_recent_changes(response)
            return

        # See ADR-084: restrict parsing to on-site MixesDB article pages outside utility namespaces
        if self.is_mix_url(response.url):
            yield from self.parse_mix_page(response)
            return

        self.logger.warning(f"No parser matched for URL: {response.url}")

    def parse_api_search_results(self, response):
        """Parse MediaWiki search API JSON results and follow mix links"""
        try:
            data = json.loads(response.text)
            hits = data.get('query', {}).get('search', [])
            self.logger.info(f"API search found {len(hits)} hits for {response.url}")
            max_results = int(os.getenv('MIXESDB_MAX_RESULTS_PER_SEARCH', '5'))
            yielded = 0
            for hit in hits:
                title = hit.get('title')
                if not title:
                    continue
                if any(title.startswith(ns + ':') for ns in ['Category', 'Special', 'MixesDB', 'Help', 'File', 'Talk', 'User']):
                    continue
                full_url = f"https://www.mixesdb.com/w/{quote(title.replace(' ', '_'))}"
                if self.is_mix_url(full_url):
                    if not self.force_run and self.is_source_processed(full_url):
                        continue
                    yielded += 1
                    self.logger.info(f"Yielding Request from API hit: {full_url}")
                    yield scrapy.Request(
                        url=full_url,
                        callback=self.parse_mix_page,
                        errback=self.handle_error,
                        dont_filter=True,
                        meta={'download_timeout': 30}
                    )
                    if yielded >= max_results:
                        break
        except Exception as e:
            self.logger.warning(f"Failed to parse MixesDB API search results: {e}")

    def parse_search_results(self, response):
        """Parse search results and follow mix links"""
        mix_links = response.css('div.mw-search-result-heading a::attr(href), ul.mw-search-results li a::attr(href)').getall()

        self.logger.info(f"🔍 parse_search_results: Found {len(mix_links)} links from CSS selectors")
        self.logger.info(f"🔍 First 3 links: {mix_links[:3]}")

        # See ADR-084: cap to 5 results per listing page to prevent timeouts at 15s delay
        max_results = int(os.getenv('MIXESDB_MAX_RESULTS_PER_SEARCH', '5'))

        requests_yielded = 0
        valid_links = []
        for link in mix_links:
            full_url = response.urljoin(link)
            if self.is_mix_url(full_url):
                if not self.force_run and self.is_source_processed(full_url):
                    continue
                if full_url not in valid_links:
                    valid_links.append(full_url)
                    if len(valid_links) >= max_results:
                        break

        for full_url in valid_links:
            self.logger.info(f"🚀 Yielding Request for: {full_url}")
            requests_yielded += 1
            yield scrapy.Request(
                url=full_url,
                callback=self.parse_mix_page,
                errback=self.handle_error,
                dont_filter=True,
                meta={'download_timeout': 30}
            )

        self.logger.info(f"🔍 parse_search_results COMPLETE: Yielded {requests_yielded} requests")

    def parse_category_page(self, response):
        """Parse category pages for mix links using LLM"""
        mix_links = []

        try:
            import sys
            import os
            sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
            from llm_scraper_engine import ScrapyLLMExtractor

            llm_extractor = ScrapyLLMExtractor("mixesdb")
            llm_links = llm_extractor.extract_tracklists(response)

            if llm_links:
                self.logger.info(f"LLM extraction found {len(llm_links)} mix links")
                mix_links = llm_links[:10]

        except Exception as e:
            self.logger.warning(f"LLM extraction failed for MixesDB: {e}, falling back to CSS")

        if not mix_links:
            mix_links = response.css('li.gallerybox div.gallerytext a::attr(href), ul#catSubList a::attr(href), #mw-pages a::attr(href), div.mw-category a::attr(href), li a::attr(href)').getall()

        max_results = int(os.getenv('MIXESDB_MAX_RESULTS_PER_CATEGORY', '5'))

        valid_links = []
        for link in mix_links:
            full_url = response.urljoin(link)
            if self.is_mix_url(full_url):
                if not self.force_run and self.is_source_processed(full_url):
                    continue
                if full_url not in valid_links:
                    valid_links.append(full_url)
                    if len(valid_links) >= max_results:
                        break

        for full_url in valid_links:
            yield scrapy.Request(
                url=full_url,
                callback=self.parse_mix_page,
                errback=self.handle_error,
                dont_filter=True,
                meta={'download_timeout': 30}
            )

    def parse_recent_changes(self, response):
        """Parse recent changes for new mix links"""
        recent_links = response.css('ul.special li a::attr(href)').getall()

        max_results = int(os.getenv('MIXESDB_MAX_RESULTS_PER_RECENT', '5'))

        for link in recent_links[:max_results]:
            full_url = response.urljoin(link)
            if self.is_mix_url(full_url):
                if self.is_source_processed(full_url):
                    self.logger.debug(f"Skipping already processed URL: {full_url}")
                    continue
                yield scrapy.Request(
                    url=full_url,
                    callback=self.parse_mix_page,
                    errback=self.handle_error,
                    meta={'download_timeout': 30}
                )

    def is_mix_page(self, response):
        """Check if current page is a mix page"""
        if any(p in response.url for p in ['Special:', 'Category:', 'search=', 'index.php?']):
            return False
        return bool(response.css('ol.tracklist, div.tracklist-section, table.tracklist, ul.tracklist')) or (
            bool(response.xpath('//h2[contains(., "Tracklist")]')) and bool(response.xpath('//ol//li'))
        )

    NON_MIX_NAMESPACES = frozenset({
        'special', 'category', 'user', 'talk', 'file', 'image', 'media', 'template',
        'help', 'mediawiki', 'mixesdb', 'project', 'module', 'portal', 'explorer',
    })

    def is_mix_url(self, url):
        """Check if URL is an on-site MixesDB article that can hold a mix tracklist.

        Rejects outside hosts (for example discord.gg links on mix pages), non-HTTP
        schemes, anything outside /w/, query-string pages (search, index.php) and
        wiki or meta namespaces (Special:, Category:, User:, *_talk: and so on).
        """
        if not url:
            return False
        try:
            parsed = urlparse(url)
        except ValueError:
            return False
        if parsed.scheme not in ('http', 'https'):
            return False
        host = (parsed.hostname or '').lower()
        if host != 'mixesdb.com' and not host.endswith('.mixesdb.com'):
            return False
        if not parsed.path.startswith('/w/') or parsed.query:
            return False
        title = unquote(parsed.path[len('/w/'):]).strip()
        if not title or title in ('Main_Page', 'index.php'):
            return False
        if ':' in title:
            namespace = title.split(':', 1)[0].strip().lower().replace(' ', '_')
            if namespace in self.NON_MIX_NAMESPACES or namespace.endswith('_talk'):
                return False
        return True

    def parse_mix_page(self, response):
        """Parse individual mix page with CSS selector-based extraction"""
        try:
            self.logger.info(f"🔍 [DEBUG] parse_mix_page ENTRY for URL: {response.url}")
            self.logger.info(f"🔍 [DEBUG] Response status: {response.status}, encoding: {response.encoding}")

            self.last_response = response

            # See ADR-084: re-check MixesDB article URL invariant on direct callbacks and redirects
            if not self.is_mix_url(response.url):
                self.logger.info(f"Skipped {response.url}: not an on-site MixesDB mix page")
                return

            self.logger.info(f"🔍 [DEBUG] Calling extract_enhanced_setlist_data...")
            setlist_data = self.extract_enhanced_setlist_data(response)
            self.logger.info(f"🔍 [DEBUG] Setlist data extracted: {bool(setlist_data)}")

            self.logger.info(f"🔍 [DEBUG] Calling extract_enhanced_tracks...")
            tracks_data = self.extract_enhanced_tracks(response, setlist_data)
            self.logger.info(f"🔍 [DEBUG] Tracks data returned: {len(tracks_data) if tracks_data else 0} tracks")

            # See ADR-084: skip pages with zero parsed tracks without yielding partial items
            if not tracks_data:
                self.logger.info(f"Skipped {response.url}: 0 tracks parsed, no playlist yielded")
                return

            if setlist_data:
                yield EnhancedSetlistItem(**setlist_data)

            # See ADR-084: let downstream validation filter generic DJ names without dropping tracks
            artist_data = self.extract_artist_data(response)
            if artist_data:
                yield EnhancedArtistItem(**artist_data)

            self.logger.info(f"✅ CSS extraction: {len(tracks_data)} tracks found from {response.url}")

            # See ADR-084: yield playlist item first before tracks
            if setlist_data and tracks_data:
                track_names = [track_info['track']['track_name'] for track_info in tracks_data if track_info.get('track', {}).get('track_name')]
                playlist_item = self.create_playlist_item_from_setlist(setlist_data, response.url, track_names)
                if playlist_item:
                    self.logger.info(f"Yielding playlist item: {playlist_item.get('name')} with {len(track_names)} tracks")
                    yield playlist_item

            for track_info in tracks_data:
                yield EnhancedTrackItem(**track_info['track'])

                for relationship in track_info['relationships']:
                    yield EnhancedTrackArtistItem(**relationship)

                # See ADR-084: SetlistTrackItem is sole Bronze track source and requires source_url
                if setlist_data:
                    yield EnhancedSetlistTrackItem(
                        setlist_name=setlist_data['setlist_name'],
                        track_name=track_info['track']['track_name'],
                        artist_name=track_info['track'].get('artist_name', ''),
                        track_order=track_info['track_order'],
                        start_time=track_info['track'].get('start_time'),
                        source_url=response.url,
                        data_source=self.name,
                        scrape_timestamp=datetime.utcnow()
                    )

            self.logger.info(f"🔍 Adjacency check: setlist_data={bool(setlist_data)}, tracks_data_len={len(tracks_data)}")
            if setlist_data and len(tracks_data) > 1:
                self.logger.info(f"✅ Calling generate_track_adjacencies() for {len(tracks_data)} tracks")
                yield from self.generate_track_adjacencies(tracks_data, setlist_data)
            else:
                self.logger.warning(f"❌ Skipping adjacency generation: setlist_data={bool(setlist_data)}, tracks={len(tracks_data)}")

        except Exception as e:
            self.logger.error(f"Error parsing mix page {response.url}: {e}")
        finally:
            self.mark_source_processed(response.url)

    def is_source_processed(self, url: str) -> bool:
        if not url:
            return False
        if url in self.processed_mix_urls:
            return True
        if not self.redis_client:
            return False
        digest = hashlib.sha1(url.encode('utf-8')).hexdigest()
        key = f"{self.redis_prefix}:{digest}"
        try:
            return bool(self.redis_client.exists(key))
        except Exception as exc:
            self.logger.debug("Redis exists check failed for MixesDB: %s", exc)
            return False

    def mark_source_processed(self, url: str) -> None:
        if not url:
            return
        self.processed_mix_urls.add(url)
        if not self.redis_client:
            return
        digest = hashlib.sha1(url.encode('utf-8')).hexdigest()
        key = f"{self.redis_prefix}:{digest}"
        try:
            self.redis_client.setex(key, self.source_ttl_seconds, datetime.utcnow().isoformat())
        except Exception as exc:
            self.logger.debug("Redis setex failed for MixesDB: %s", exc)

    def closed(self, reason):
        self.record_run_timestamp()

    def record_run_timestamp(self):
        if not self.redis_client or not self.last_run_key:
            return
        try:
            self.redis_client.setex(self.last_run_key, self.run_ttl_seconds, datetime.utcnow().isoformat())
        except Exception as exc:
            self.logger.debug("Redis setex failed for MixesDB last run tracking: %s", exc)

    def extract_enhanced_setlist_data(self, response):
        """Extract comprehensive setlist metadata"""
        try:
            page_title = response.css('h1#firstHeading span.mw-page-title-main::text').get()
            if not page_title:
                return None

            title_match = re.match(r'(\d{4}-\d{2}-\d{2})\s*-\s*(.*?)\s*-\s*(.*)', page_title)

            if title_match:
                set_date_str, dj_name, event_name = title_match.groups()
                set_date = datetime.strptime(set_date_str, '%Y-%m-%d').date()
            else:
                dj_name = page_title.strip()
                event_name = None
                set_date = None

            venue_info = self.extract_venue_info(response)
            duration = self.extract_duration(response)
            genre_tags = self.extract_genre_tags(response)

            audio_quality = self.extract_audio_quality(response)

            track_elements = response.css('ol.tracklist li, div.tracklist-section ul li')
            total_tracks = len(track_elements)

            return {
                'setlist_name': page_title,
                'normalized_name': page_title.lower().strip(),
                'dj_artist_name': dj_name.strip() if dj_name else None,
                'event_name': event_name.strip() if event_name else None,
                'venue_name': venue_info.get('name'),
                'venue_location': venue_info.get('location'),
                'set_date': set_date,
                'duration_minutes': duration,
                'event_type': self.classify_event_type(event_name),
                'audio_quality': audio_quality,
                'genre_tags': genre_tags,
                'total_tracks': total_tracks,
                'description': self.extract_description(response),
                'external_urls': json.dumps({'mixesdb': response.url}),
                'metadata': json.dumps({
                    'source': 'mixesdb',
                    'page_title': page_title,
                    'last_updated': self.extract_last_updated(response),
                    'scraped_at': datetime.utcnow().isoformat()
                }),
                'data_source': self.name,
                'scrape_timestamp': datetime.utcnow(),
                'created_at': datetime.utcnow()
            }

        except Exception as e:
            self.logger.error(f"Error extracting setlist data: {e}")
            return None

    def extract_artist_data(self, response):
        """Extract comprehensive artist information"""
        page_title = response.css('h1#firstHeading span.mw-page-title-main::text').get()
        if not page_title:
            return None

        title_match = re.match(r'\d{4}-\d{2}-\d{2}\s*-\s*(.*?)\s*-\s*.*', page_title)
        artist_name = title_match.group(1).strip() if title_match else page_title.strip()

        if not artist_name:
            return None

        genre_preferences = self.extract_genre_tags(response)

        return {
            'artist_name': artist_name,
            'normalized_name': artist_name.lower().strip(),
            'genre_preferences': genre_preferences,
            'external_urls': json.dumps({
                'mixesdb_context': response.url
            }),
            'metadata': json.dumps({
                'discovered_in_mix': page_title,
                'mix_url': response.url,
                'scraped_at': datetime.utcnow().isoformat()
            }),
            'data_source': self.name,
            'scrape_timestamp': datetime.utcnow(),
            'created_at': datetime.utcnow()
        }

    def create_playlist_item_from_setlist(self, setlist_data, source_url, track_names=None):
        """Create a PlaylistItem from setlist metadata for database storage"""
        try:
            track_count = len(track_names) if track_names else setlist_data.get('total_tracks', 0)

            playlist_item = PlaylistItem(
                item_type='playlist',
                name=setlist_data.get('setlist_name'),
                source='mixesdb',
                source_url=source_url,
                dj_name=setlist_data.get('dj_artist_name'),
                artist_name=setlist_data.get('dj_artist_name'),
                curator=setlist_data.get('dj_artist_name'),
                event_name=setlist_data.get('event_name'),
                event_date=setlist_data.get('set_date'),
                venue_name=setlist_data.get('venue_name'),
                tracks=track_names,
                total_tracks=track_count,
                description=setlist_data.get('description'),
                genre_tags=setlist_data.get('genre_tags'),
                duration_minutes=None,
                bpm_range=setlist_data.get('bpm_range'),
                data_source=self.name,
                scrape_timestamp=datetime.utcnow(),
                created_at=datetime.utcnow(),
                tracklist_count=track_count,
                scrape_error=None,
                last_scrape_attempt=datetime.utcnow(),
                parsing_version="mixesdb_v1.1_xpath_fixed"
            )

            self.logger.debug(f"Created playlist item: {setlist_data.get('setlist_name')} with {track_count} tracks")
            return playlist_item

        except Exception as e:
            self.logger.error(f"Error creating playlist item: {e}")
            return None

    def extract_enhanced_tracks(self, response, setlist_data):
        """Extract tracks with comprehensive metadata using CSS selectors"""
        self.logger.info(f"🔍 [DEBUG] extract_enhanced_tracks ENTRY")
        tracks_data = []

        # See ADR-084: append new XPath selectors as cascading fallbacks across MediaWiki versions
        from bs4 import BeautifulSoup
        from scrapy import Selector
        soup = BeautifulSoup(response.text, 'html.parser')
        heading_el = soup.find(lambda el: el.name in ['h2', 'h3'] and 'tracklist' in el.get_text().lower())
        track_elements = []

        if heading_el:
            self.logger.info(f"🔍 [DEBUG] Tracklist heading found: {heading_el.get_text(strip=True)}")
            curr = heading_el.parent if heading_el.parent and heading_el.parent.name == 'div' and any(
                'mw-heading' in c for c in (heading_el.parent.get('class') or [])
            ) else heading_el

            curr = curr.next_sibling
            while curr:
                if getattr(curr, 'name', None):
                    classes = curr.get('class') or []
                    is_next_header = curr.name in ['h2', 'h3'] or (
                        curr.name == 'div' and any('mw-heading' in c for c in classes)
                    )
                    if is_next_header:
                        self.logger.debug(f"Reached next section header: {curr.get_text(strip=True)[:50]}")
                        break

                    if curr.name == 'ol':
                        for li in curr.find_all('li', recursive=False):
                            track_elements.append(Selector(text=str(li)))
                    elif hasattr(curr, 'find_all'):
                        for sub_ol in curr.find_all('ol'):
                            for li in sub_ol.find_all('li', recursive=False):
                                track_elements.append(Selector(text=str(li)))
                curr = curr.next_sibling

            self.logger.info(f"🔍 Collected {len(track_elements)} track elements across all <ol> blocks before next header")
        else:
            self.logger.warning(f"🔍 [DEBUG] No Tracklist heading found on page!")

        if not track_elements:
            track_elements = response.css('ol li, ul.tracklist li, div.tracklist-section ul li, div.list-track')
            self.logger.info(f"🔍 [DEBUG] CSS fallback pattern (includes div.list-track): {len(track_elements)} elements")

        self.logger.info(f"🔍 [DEBUG] FINAL track_elements count: {len(track_elements)}")
        self.logger.info(f"Found {len(track_elements)} track elements from {response.url}")

        for i, track_el in enumerate(track_elements):
            try:
                track_text_parts = track_el.css('::text').getall()
                track_string = " ".join([t.strip() for t in track_text_parts if t.strip()])

                if not track_string:
                    continue

                # See ADR-084: extract Label - CatNum brackets before artist/title parsing
                label_pattern = r'\[([^\]]+?)\s+-\s+([^\]]+?)\]'
                label_match = re.search(label_pattern, track_string)

                label_name = None
                catalog_number = None

                if label_match:
                    label_name = label_match.group(1).strip()
                    catalog_number = label_match.group(2).strip()
                    track_string = track_string[:label_match.start()].strip()
                    self.logger.debug(f"Extracted label: {label_name}, catalog: {catalog_number}")

                parsed_track = parse_track_string(track_string)

                # See ADR-084: preserve unidentified track slots with Unknown Artist to avoid position gaps
                if parsed_track is None or parsed_track['track_name'].lower() in ['id', '?', 'unknown', 'id - id'] or not parsed_track['primary_artists']:
                    parsed_track = {
                        'track_name': track_string,
                        'primary_artists': ['Unknown Artist'],
                        'is_remix': False,
                        'is_mashup': False
                    }

                start_time = self.extract_start_time_from_string(track_string)

                bpm = self.extract_bpm_from_string(track_string)

                musical_key = self.extract_key_from_string(track_string)

                genre = self.infer_genre_from_context(response, parsed_track)

                primary_artists = parsed_track.get('primary_artists', [])

                track_id = generate_track_id_from_parsed(parsed_track)

                is_remix = parsed_track.get('is_remix', False)
                # See ADR-084: set remix_type before ValidationPipeline runs ahead of EnrichmentPipeline
                remix_type = (parsed_track.get('remix_type') or 'unknown') if is_remix else None

                track_item = {
                    'track_id': track_id,
                    'track_name': parsed_track['track_name'],
                    'artist_name': primary_artists[0] if primary_artists else 'Unknown Artist',  # See ADR-084: default Unknown Artist matches persistence pipeline expectation
                    'normalized_title': parsed_track['track_name'].lower().strip(),
                    'is_remix': is_remix,
                    'is_mashup': parsed_track.get('is_mashup', False),
                    'mashup_components': parsed_track.get('mashup_components'),
                    'bpm': bpm,
                    'musical_key': musical_key,
                    'genre': genre,
                    'record_label': label_name,
                    'catalog_number': catalog_number,
                    'start_time': start_time,
                    'track_type': 'Mix',
                    'source_context': track_string,
                    'source_url': response.url,
                    'position_in_source': len(tracks_data) + 1,
                    'remix_type': remix_type,
                    'metadata': json.dumps({
                        'original_string': track_string,
                        'extraction_source': 'mixesdb',
                        'mix_context': setlist_data.get('setlist_name') if setlist_data else None,
                        'is_identified': parsed_track['track_name'] != "Unknown Track",
                        'label': label_name,
                        'catalog': catalog_number
                    }),
                    'external_urls': json.dumps({'mixesdb_context': response.url}),
                    'data_source': self.name,
                    'scrape_timestamp': datetime.utcnow(),
                    'created_at': datetime.utcnow()
                }

                self.logger.debug(f"Generated track_id {track_id} for: {primary_artists[0] if primary_artists else 'Unknown'} - {parsed_track['track_name']}")

                relationships = []

                for j, artist in enumerate(primary_artists):
                    relationships.append({
                        'track_name': parsed_track['track_name'],
                        'artist_name': artist,
                        'artist_role': 'primary',
                        'position': j,
                        'data_source': self.name,
                        'scrape_timestamp': datetime.utcnow(),
                        'created_at': datetime.utcnow()
                    })

                for j, artist in enumerate(parsed_track.get('featured_artists', [])):
                    relationships.append({
                        'track_name': parsed_track['track_name'],
                        'artist_name': artist,
                        'artist_role': 'featured',
                        'position': j + 1,
                        'data_source': self.name,
                        'scrape_timestamp': datetime.utcnow(),
                        'created_at': datetime.utcnow()
                    })

                for j, artist in enumerate(parsed_track.get('remixer_artists', [])):
                    relationships.append({
                        'track_name': parsed_track['track_name'],
                        'artist_name': artist,
                        'artist_role': 'remixer',
                        'position': j + 1,
                        'contribution_type': 'remix',
                        'data_source': self.name,
                        'scrape_timestamp': datetime.utcnow(),
                        'created_at': datetime.utcnow()
                    })

                tracks_data.append({
                    'track': track_item,
                    'relationships': relationships,
                    'track_order': len(tracks_data) + 1
                })

            except Exception as e:
                self.logger.error(f"Error parsing track {i+1}: {e}")
                continue

        return tracks_data

    def extract_venue_info(self, response):
        """Extract venue information from page"""
        venue_text = response.css('li:contains("Venue:") a::text').get()
        if venue_text:
            return {'name': venue_text.strip(), 'location': None}

        page_title = response.css('h1#firstHeading span.mw-page-title-main::text').get()
        if page_title:
            venue_match = re.search(r'@\s*(.*?)(?:,|\s*\||$)', page_title)
            if venue_match:
                venue_name = venue_match.group(1).strip()
                location_match = re.search(r'@.*?,\s*(.*?)(?:\s*\||$)', page_title)
                location = location_match.group(1).strip() if location_match else None
                return {'name': venue_name, 'location': location}

        return {'name': None, 'location': None}

    def extract_duration(self, response):
        """Extract mix duration in minutes"""
        duration_text = response.css('li:contains("Duration:"), li:contains("Length:")').re_first(r'(\d+):(\d+)')
        if duration_text:
            try:
                hours, minutes = map(int, duration_text.split(':'))
                return hours * 60 + minutes
            except (ValueError, AttributeError):
                pass
        return None

    def extract_genre_tags(self, response):
        """Extract genre tags from page"""
        genre_links = response.css('div.mw-normal-catlinks a::text').getall()
        genres = []

        electronic_genres = [
            'techno', 'house', 'trance', 'progressive', 'electro', 'dubstep',
            'drum and bass', 'breakbeat', 'ambient', 'minimal', 'deep house',
            'tech house', 'progressive house', 'big room', 'future bass'
        ]

        for link_text in genre_links:
            for genre in electronic_genres:
                if genre.lower() in link_text.lower():
                    genres.append(genre.title())

        return list(set(genres)) if genres else None

    def extract_audio_quality(self, response):
        """Extract audio quality information"""
        quality_indicators = ['320kbps', '256kbps', '192kbps', 'FLAC', 'WAV', 'MP3', 'Lossless']
        page_text = response.css('body').get() or ""

        for quality in quality_indicators:
            if quality.lower() in page_text.lower():
                return quality

        return 'Unknown'

    def extract_description(self, response):
        """Extract mix description or notes"""
        description_selectors = [
            'div.description::text',
            'p:contains("Notes:")::text',
            'div.notes::text'
        ]

        for selector in description_selectors:
            description = response.css(selector).get()
            if description:
                return description.strip()

        return None

    def extract_last_updated(self, response):
        """Extract last updated date"""
        last_updated = response.css('li:contains("Article Last Updated Date:")::text').get()
        if last_updated:
            date_match = re.search(r'Date:\s*(.*)', last_updated)
            if date_match:
                return date_match.group(1).strip()
        return None

    def classify_event_type(self, event_name):
        """Classify the type of event based on name"""
        if not event_name:
            return None

        event_name_lower = event_name.lower()

        if any(word in event_name_lower for word in ['essential mix', 'radio', 'podcast', 'show']):
            return 'Radio Show'
        elif any(word in event_name_lower for word in ['festival', 'ultra', 'tomorrowland', 'edc']):
            return 'Festival'
        elif any(word in event_name_lower for word in ['club', 'night', 'residency']):
            return 'Club Night'
        elif 'live' in event_name_lower:
            return 'Live Performance'
        else:
            return 'DJ Set'

    def extract_start_time_from_string(self, track_string):
        """Extract start time from track string"""
        time_patterns = [
            r'\[(\d{1,2}:\d{2}(?::\d{2})?)\]',
            r'(\d{1,2}:\d{2}(?::\d{2})?)\s*-',
            r'^(\d{1,2}:\d{2}(?::\d{2})?)'
        ]

        for pattern in time_patterns:
            match = re.search(pattern, track_string)
            if match:
                return match.group(1)
        return None

    def extract_bpm_from_string(self, track_string):
        """Extract BPM from track string"""
        bpm_match = re.search(r'(\d{2,3})\s*bpm', track_string, re.IGNORECASE)
        if bpm_match:
            try:
                bpm = float(bpm_match.group(1))
                return bpm if 60 <= bpm <= 200 else None
            except ValueError:
                pass
        return None

    def extract_key_from_string(self, track_string):
        """Extract musical key from track string"""
        key_pattern = r'\b([A-G][#b]?(?:maj|min|m)?)\b'
        key_match = re.search(key_pattern, track_string)
        if key_match:
            return key_match.group(1)
        return None

    def generate_track_adjacencies(self, tracks_data, setlist_data):
        """
        Generate track adjacency relationships within a single mix.
        Creates adjacency items for tracks within 3 positions of each other.
        """
        if not tracks_data or len(tracks_data) < 2:
            return

        setlist_name = setlist_data.get('setlist_name', 'Unknown Mix')
        setlist_id = setlist_data.get('setlist_id', f"mix_{hash(setlist_name)}")

        sorted_tracks = sorted(tracks_data, key=lambda x: x.get('track_order', 0))

        adjacency_count = 0
        for i in range(len(sorted_tracks)):
            for j in range(i + 1, min(i + 4, len(sorted_tracks))):
                track_1 = sorted_tracks[i]
                track_2 = sorted_tracks[j]

                distance = abs(track_1.get('track_order', 0) - track_2.get('track_order', 0))

                if distance == 1:
                    transition_type = "sequential"
                elif distance <= 3:
                    transition_type = "close_proximity"
                else:
                    continue

                adjacency_item = EnhancedTrackAdjacencyItem(
                    track_1_name=track_1['track']['track_name'],
                    track_1_id=track_1['track'].get('track_id'),
                    track_2_name=track_2['track']['track_name'],
                    track_2_id=track_2['track'].get('track_id'),
                    track_1_position=track_1.get('track_order'),
                    track_2_position=track_2.get('track_order'),
                    distance=distance,
                    setlist_name=setlist_name,
                    setlist_id=setlist_id,
                    source_context=f"mixesdb:{setlist_name}",
                    transition_type=transition_type,
                    occurrence_count=1,
                    created_at=datetime.utcnow(),
                    data_source=self.name,
                    scrape_timestamp=datetime.utcnow()
                )

                yield adjacency_item
                adjacency_count += 1

        if adjacency_count > 0:
            self.logger.info(f"Generated {adjacency_count} track adjacency relationships for mix: {setlist_name}")

    def infer_genre_from_context(self, response, parsed_track):
        """Infer genre from page context and track characteristics"""
        page_title = response.css('h1#firstHeading span.mw-page-title-main::text').get() or ""

        if any(word in page_title.lower() for word in ['essential mix', 'radio 1']):
            return 'Electronic'
        elif 'progressive' in page_title.lower():
            return 'Progressive House'
        elif any(word in page_title.lower() for word in ['techno', 'tech']):
            return 'Techno'
        elif 'trance' in page_title.lower():
            return 'Trance'

        track_name = parsed_track.get('track_name', '').lower()
        if any(word in track_name for word in ['remix', 'edit', 'mix']):
            return 'Electronic'

        return None


    def handle_error(self, failure):
        """Handle request failures"""
        self.logger.error(f"Request failed: {failure.request.url} - {failure.value}")

    def closed(self, reason):
        """Log spider completion statistics"""
        self.logger.info(f"Enhanced MixesDB spider closed: {reason}")
