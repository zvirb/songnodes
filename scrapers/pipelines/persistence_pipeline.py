"""
Persistence Pipeline for SongNodes Scrapers (Priority 300)

Persists validated and enriched items to PostgreSQL database.
Implements Scrapy Specification Section VI.1: Separation of Concerns

Responsibilities:
- Database connection pooling (asyncpg)
- Upsert logic (INSERT ... ON CONFLICT DO UPDATE)
- Batch processing for performance
- Transaction management
- Periodic flushing to handle Scrapy/Twisted async issues

Refactored from database_pipeline.py with clean separation of concerns.

Usage:
    ITEM_PIPELINES = {
        'pipelines.validation_pipeline.ValidationPipeline': 100,
        'pipelines.enrichment_pipeline.EnrichmentPipeline': 200,
        'pipelines.persistence_pipeline.PersistencePipeline': 300,
    }
"""
import asyncio
import asyncpg
import json
import logging
import threading
from collections.abc import Mapping
from datetime import datetime, date
from typing import Dict, List, Any, Optional
from scrapy import Spider

try:
    from prometheus_client import Counter, Gauge
    METRICS_AVAILABLE = True
except ImportError:
    METRICS_AVAILABLE = False
    logging.warning("Prometheus client not available - metrics disabled")

logger = logging.getLogger(__name__)

if METRICS_AVAILABLE:
    playlists_created = Counter(
        'playlists_created_total',
        'Total playlists created',
        ['source', 'tracklist_count']
    )

    silent_failures = Counter(
        'silent_scraping_failures_total',
        'Playlists with 0 tracks and no error',
        ['source', 'parsing_version']
    )

    tracks_extracted = Counter(
        'tracks_extracted_total',
        'Total tracks extracted',
        ['source']
    )


def _plain(value: Any) -> Any:
    """Scrapy Items (and other mappings) become dicts and tuples become lists, recursively."""
    if isinstance(value, Mapping):
        return {str(k): _plain(v) for k, v in value.items()}
    if isinstance(value, (list, tuple)):
        return [_plain(v) for v in value]
    return value


def _bronze_raw_json(item: Any) -> str:
    """BRZ2: raw_json text for a bronze row, always a JSON object for an Item or dict.

    ``json.dumps`` on a scrapy Item falls back to ``str(item)`` (an Item is not a dict),
    which stored a JSON string of the Item repr that ingest could not read.
    """
    return json.dumps(_plain(item), default=str)


def _bronze_playlist_identity(item: Any) -> tuple:
    """BRZ3: (source_url, source_playlist_id) upsert key for a bronze playlist row.

    The MixesDB spider yields its EnhancedSetlistItem (URL only in ``external_urls``)
    before the PlaylistItem, so the URL defaulted to 'unknown' and the id stayed NULL.
    Postgres treats NULLs in a UNIQUE key as distinct, so every re-scrape inserted a
    new row. Without a source id the page URL is the id, which keeps the key non-null.
    """
    source_url = item.get('source_url')
    if not source_url:
        external = item.get('external_urls')
        if isinstance(external, str):
            try:
                external = json.loads(external)
            except ValueError:
                external = None
        if isinstance(external, Mapping):
            source_url = next((u for u in external.values() if isinstance(u, str) and u), None)
    source_url = source_url or 'unknown'
    source_playlist_id = item.get('source_playlist_id') or item.get('playlist_id') or item.get('setlist_id')
    if not source_playlist_id and source_url != 'unknown':
        source_playlist_id = source_url
    return source_url, source_playlist_id


class PersistencePipeline:
    """
    Pipeline that persists validated and enriched items to PostgreSQL (Priority 300).

    Features:
    - Connection pooling with configurable limits (min_size=5, max_size=15)
    - Batch processing for performance (default batch_size=50)
    - Upsert operations (INSERT ... ON CONFLICT DO UPDATE)
    - Transaction management
    - Periodic background flushing (every 10 seconds)
    - Comprehensive error handling and logging
    - Supports secrets_manager for centralized credentials
    """

    @classmethod
    def from_crawler(cls, crawler):
        """
        Scrapy calls this method to instantiate the pipeline.
        Load database config from environment variables or secrets manager.

        Args:
            crawler: Scrapy crawler instance

        Returns:
            Configured PersistencePipeline instance
        """
        import os

        try:
            import sys
            parent_dir = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
            services_common = os.path.join(parent_dir, 'services', 'common')
            if services_common not in sys.path:
                sys.path.insert(0, services_common)

            from secrets_manager import get_database_config
            db_config = get_database_config()
            logger.info("✅ Using centralized secrets manager for database configuration")
        except ImportError:
            database_url = os.getenv('DATABASE_URL')
            if database_url and database_url.startswith('postgresql'):
                from urllib.parse import urlparse
                parsed = urlparse(database_url)
                db_config = {
                    'host': parsed.hostname or 'postgres',
                    'port': parsed.port or 5432,
                    'database': parsed.path.lstrip('/') or 'musicdb',
                    'user': parsed.username or 'musicdb_user',
                    'password': parsed.password
                }
                logger.info(f"✅ Using DATABASE_URL: {parsed.hostname}:{parsed.port}/{parsed.path.lstrip('/')}")
            else:
                db_config = {
                    'host': os.getenv('DATABASE_HOST', 'postgres'),
                    'port': int(os.getenv('DATABASE_PORT', '5432')),
                    'database': os.getenv('DATABASE_NAME', 'musicdb'),
                    'user': os.getenv('DATABASE_USER', 'musicdb_user'),
                    'password': os.getenv('DATABASE_PASSWORD') or os.getenv('POSTGRES_PASSWORD')
                }
                logger.info("⚠️ Secrets manager not available - using environment variables")

        return cls(db_config)

    def __init__(self, database_config: Dict[str, Any]):
        """
        Initialize persistence pipeline with database configuration.

        Args:
            database_config: Database connection parameters
        """
        self.config = database_config
        self.connection_pool: Optional[asyncpg.Pool] = None
        self.logger = logging.getLogger(__name__)

        self.batch_size = 50
        self.item_batches: Dict[str, List[Dict[str, Any]]] = {
            'bronze_tracks': [],
            'bronze_playlists': [],
            'artists': [],
            'tracks': [],
            'playlists': [],
            'playlist_tracks': [],
            'song_adjacency': [],
        }

        self.processed_items: Dict[str, set] = {
            'artists': set(),
            'tracks': set(),
            'playlists': set(),
            # See ADR-078: key bronze playlist tracks by (playlist, position) so duplicate tracks across sets persist
            'bronze_tracks': set()
        }

        self.stats: Dict[str, Any] = {
            'total_items': 0,
            'records_written': 0,
            'bronze_playlists_queued': 0,
            'bronze_playlists_written': 0,
            'bronze_tracks_queued': 0,
            'bronze_tracks_written': 0,
            'bronze_playlists_incomplete': 0,
            'failed_items': 0,
            'silent_failures': 0,
            'items_by_type': {}
        }

        self._current_bronze_playlist_id: Optional[str] = None
        self._playlist_id_map: Dict[str, str] = {}

        # See ADR-078: flush periodically in background thread to bypass Scrapy/Twisted close_spider limits
        self.flush_interval = 10
        self.flush_thread: Optional[threading.Thread] = None
        self._stop_flushing = threading.Event()
        self._flushing_lock = threading.Lock()
        self._pool_ready = threading.Event()
        self._persistent_loop = None

    def _periodic_flush_thread_target(self):
        """
        Background thread that periodically flushes batches to database.

        Runs in its own thread with its own asyncio event loop to bypass
        Scrapy's Twisted reactor async incompatibility. Ensures data is saved
        even if close_spider() fails.

        CRITICAL: This thread also initializes the connection pool to ensure
        the pool and event loop are in the same thread.
        """
        loop = asyncio.new_event_loop()
        asyncio.set_event_loop(loop)
        self._persistent_loop = loop

        self.logger.info(f"🔄 Starting persistent async thread for database operations")

        try:
            connection_string = (
                f"postgresql://{self.config['user']}:{self.config['password']}"
                f"@{self.config['host']}:{self.config['port']}/{self.config['database']}"
            )
            # See ADR-078: set asyncpg search_path to musicdb,public on pool connections
            self.connection_pool = loop.run_until_complete(asyncpg.create_pool(
                connection_string,
                min_size=5,
                max_size=15,
                command_timeout=30,
                max_queries=50000,
                max_inactive_connection_lifetime=1800,
                server_settings={'search_path': 'musicdb,public'}
            ))
            self.logger.info("✓ Database connection pool initialized in persistent thread")
            self._pool_ready.set()

            while not self._stop_flushing.is_set():
                if self._stop_flushing.wait(timeout=self.flush_interval):
                    break

                with self._flushing_lock:
                    total_items = sum(len(batch) for batch in self.item_batches.values())
                    if total_items > 0:
                        self.logger.info(f"⏰ Periodic flush triggered ({total_items} items pending)")
                        try:
                            loop.run_until_complete(self.flush_all_batches())
                        except Exception as e:
                            self.logger.error(f"Error during periodic flush: {e}")
                            import traceback
                            self.logger.error(traceback.format_exc())

            self.logger.info("✓ Periodic flushing thread stopped")
        except Exception as e:
            self.logger.error(f"Error in persistent async thread: {e}")
            import traceback
            self.logger.error(traceback.format_exc())
            self._pool_ready.set()
        finally:
            # See ADR-078: keep worker event loop open until close_spider finishes final flush
            pass

    def open_spider(self, spider: Spider):
        """
        Initialize connection pool when spider starts.

        Starts a persistent thread that manages both the connection pool
        and periodic flushing. The thread runs with its own event loop to
        avoid Twisted/asyncio conflicts.

        Args:
            spider: Spider instance
        """
        self._stop_flushing.clear()
        self._pool_ready.clear()
        self.flush_thread = threading.Thread(
            target=self._periodic_flush_thread_target,
            daemon=True,
            name="PersistencePipelinePersistentThread"
        )
        self.flush_thread.start()

        if not self._pool_ready.wait(timeout=30):
            raise RuntimeError("Timeout waiting for database connection pool initialization")

        self.logger.info("✓ Persistent async thread started and pool ready")

    async def process_item(self, item: Dict[str, Any], spider: Spider) -> Dict[str, Any]:
        """
        Process a validated and enriched item and add to appropriate batch.

        Args:
            item: Scrapy item (already validated and enriched)
            spider: Spider instance

        Returns:
            Processed item

        Raises:
            Exception: If processing fails
        """
        try:
            if not self.connection_pool:
                self.logger.error("Connection pool not initialized! open_spider was not called properly.")
                self.logger.warning("Attempting emergency initialization...")
                self.open_spider(spider)

            self.stats['total_items'] += 1

            item_type = self._determine_item_type(item)

            item_class_name = item.__class__.__name__ if hasattr(item, '__class__') else 'dict'
            self.logger.info(
                f"🔍 Processing item #{self.stats['total_items']}: class={item_class_name}, type={item_type}"
            )

            if item_type == 'artist':
                await self._process_artist_item(item)
            elif item_type == 'track':
                await self._process_track_item(item)
            elif item_type == 'playlist' or item_type == 'setlist':
                await self._process_playlist_item(item)
            elif item_type == 'playlist_track':
                await self._process_playlist_track_item(item)
            elif item_type == 'track_adjacency':
                await self._process_adjacency_item(item)
            else:
                self.logger.warning(f"❌ Unknown item type: {item_type} (class={item_class_name})")
                return item

            if item_type not in self.stats['items_by_type']:
                self.stats['items_by_type'][item_type] = 0
            self.stats['items_by_type'][item_type] += 1

            batch_sizes = {k: len(v) for k, v in self.item_batches.items() if v}
            self.logger.info(
                f"✓ Queued {item_type} item to batches. Current batch sizes: {batch_sizes}"
            )

            return item

        except Exception as e:
            self.stats['failed_items'] += 1
            self.logger.error(f"❌ Error processing item #{self.stats['total_items']}: {e}")
            import traceback
            self.logger.error(traceback.format_exc())
            raise

    async def _process_artist_item(self, item: Dict[str, Any]):
        """
        Process artist item and add to batch.

        Args:
            item: Artist item
        """
        artist_name = item.get('artist_name', '').strip()
        if not artist_name or artist_name in self.processed_items['artists']:
            return

        self.processed_items['artists'].add(artist_name)
        self.item_batches['artists'].append({
            'name': artist_name,
            'genre': item.get('genre'),
            'country': item.get('country'),
            'popularity_score': item.get('popularity_score'),
            'spotify_id': item.get('spotify_id'),
            'apple_music_id': item.get('apple_music_id'),
            'soundcloud_id': item.get('soundcloud_id')
        })

        if len(self.item_batches['artists']) >= self.batch_size:
            await self._flush_batch('artists')

    async def _process_track_item(self, item: Dict[str, Any]):
        """
        Process track/song item and add to BOTH bronze and silver batches.

        Medallion architecture: Raw data → Bronze → Silver

        Args:
            item: Track item
        """
        track_name = item.get('track_name') or item.get('title', '').strip()
        if not track_name:
            self.logger.warning(
                f"⚠️ Track item missing track_name/title. Available fields: {list(item.keys())}",
                extra={
                    'item_type': 'track',
                    'missing_field': 'track_name',
                    'item_keys': list(item.keys()),
                    'source': item.get('data_source', 'unknown')
                }
            )
            return

        artist_name = item.get('artist_name', '').strip()
        track_key = f"{track_name}::{artist_name}"

        # See ADR-078: queue bronze before title::artist dedupe and skip standalone tracks lacking playlist FK
        has_playlist_context = item.get('_bronze_playlist_id') is not None or item.get('_track_position') is not None
        if has_playlist_context:
            bronze_key = (
                item.get('_bronze_playlist_id') or item.get('_playlist_name'),
                item.get('_track_position'),
            )
            if bronze_key not in self.processed_items['bronze_tracks']:
                self.processed_items['bronze_tracks'].add(bronze_key)
                self.item_batches['bronze_tracks'].append(item)
                self.stats['bronze_tracks_queued'] += 1
                self.logger.debug(
                    f"✓ Track '{track_name}' queued to bronze_tracks (has playlist context: "
                    f"playlist_id={item.get('_bronze_playlist_id')}, position={item.get('_track_position')})"
                )
                if len(self.item_batches['bronze_tracks']) >= self.batch_size:
                    await self._flush_batch('bronze_tracks')
        else:
            # See ADR-078: drop standalone tracks from silver so no item skips bronze or claims positioned dedupe slot
            self.logger.debug(
                f"⊘ Track '{track_name}' skipped for bronze_tracks and silver (no playlist context - standalone track)"
            )
            return

        if track_key in self.processed_items['tracks']:
            self.logger.debug(f"Duplicate track skipped for silver: {track_key}")
            return

        missing_fields = []
        if not artist_name:
            missing_fields.append('artist_name')
        if not item.get('track_id'):
            missing_fields.append('track_id')

        if missing_fields:
            self.logger.warning(
                f"⚠️ Track '{track_name}' missing critical fields: {', '.join(missing_fields)}",
                extra={
                    'track_name': track_name,
                    'artist_name': artist_name,
                    'missing_fields': missing_fields,
                    'source': item.get('data_source', 'unknown')
                }
            )

        self.processed_items['tracks'].add(track_key)

        if METRICS_AVAILABLE:
            source = item.get('data_source', 'unknown')
            tracks_extracted.labels(source=source).inc()

        artist_name = item.get('artist_name', '').strip()
        if artist_name and artist_name not in self.processed_items['artists']:
            await self._process_artist_item({'artist_name': artist_name, 'genre': item.get('genre')})

        silver_item = {
            'track_id': item.get('track_id'),
            'title': track_name,
            'artist_name': artist_name,
            'genre': item.get('genre'),
            'bpm': item.get('bpm'),
            'key': item.get('musical_key') or item.get('key'),
            'duration_seconds': item.get('duration_seconds'),
            'release_year': item.get('release_date', '').split('-')[0] if item.get('release_date') else None,
            'label': item.get('record_label') or item.get('label'),
            'spotify_id': item.get('spotify_id'),
            'musicbrainz_id': item.get('musicbrainz_id'),
            'tidal_id': item.get('tidal_id'),
            'beatport_id': item.get('beatport_id'),
            'apple_music_id': item.get('apple_music_id'),
            'soundcloud_id': item.get('soundcloud_id'),
            'deezer_id': item.get('deezer_id'),
            'youtube_music_id': item.get('youtube_music_id') or item.get('youtube_id'),
            'energy': item.get('energy'),
            'danceability': item.get('danceability'),
            'valence': item.get('valence'),
            'acousticness': item.get('acousticness'),
            'instrumentalness': item.get('instrumentalness'),
            'liveness': item.get('liveness'),
            'speechiness': item.get('speechiness'),
            'loudness': item.get('loudness'),
            'is_remix': item.get('is_remix', False),
            'is_mashup': item.get('is_mashup', False),
            'is_live': item.get('is_live', False),
            'is_cover': item.get('is_cover', False),
            'is_instrumental': item.get('is_instrumental', False),
            'is_explicit': item.get('is_explicit', False),
            'normalized_title': item.get('normalized_title'),
            'popularity_score': item.get('popularity_score'),
            '_raw_item': item
        }
        self.item_batches['tracks'].append(silver_item)

        if len(self.item_batches['tracks']) >= self.batch_size:
            # See ADR-078: flush bronze before silver so queued silver rows carry valid _bronze_id FKs
            await self._flush_batch('bronze_tracks')
            await self._flush_batch('tracks')

    async def _process_playlist_item(self, item: Dict[str, Any]):
        """
        Process playlist/setlist item with comprehensive validation.

        Args:
            item: Playlist item
        """
        self.logger.info(f"🔍 _process_playlist_item called with item keys: {list(item.keys())}")
        self.logger.info(f"🔍 Item class: {item.__class__.__name__}")
        playlist_name = item.get('setlist_name') or item.get('name', '').strip()
        self.logger.info(f"🔍 Playlist name: {playlist_name}")
        if not playlist_name or playlist_name in self.processed_items['playlists']:
            self.logger.warning(f"⚠️ Skipping playlist: name={'empty' if not playlist_name else playlist_name}, already_processed={playlist_name in self.processed_items['playlists']}")
            return

        self.processed_items['playlists'].add(playlist_name)
        self.logger.info(f"✅ Processing playlist: {playlist_name} - adding to bronze_playlists batch")

        tracklist_count = item.get('tracklist_count', item.get('total_tracks', 0))
        scrape_error = item.get('scrape_error')
        parsing_version = item.get('parsing_version', 'unknown')
        source = item.get('data_source') or item.get('source') or item.get('platform') or 'unknown'

        if tracklist_count == 0:
            if scrape_error:
                self.logger.warning(
                    f"⚠️ Playlist '{playlist_name}' failed to extract tracks: {scrape_error}",
                    extra={
                        'source': source,
                        'source_url': item.get('source_url'),
                        'error': scrape_error,
                        'parsing_version': parsing_version
                    }
                )
            else:
                self.logger.error(
                    f"🚨 SILENT FAILURE DETECTED: Playlist '{playlist_name}' has 0 tracks with no scrape_error",
                    extra={
                        'source': source,
                        'source_url': item.get('source_url'),
                        'parsing_version': parsing_version,
                        'severity': 'CRITICAL'
                    }
                )
                self.stats['silent_failures'] = self.stats.get('silent_failures', 0) + 1

                if METRICS_AVAILABLE:
                    silent_failures.labels(
                        source=source,
                        parsing_version=parsing_version
                    ).inc()

                scrape_error = f"Silent failure: 0 tracks extracted by {parsing_version}"

        if METRICS_AVAILABLE:
            playlists_created.labels(
                source=source,
                tracklist_count='0' if tracklist_count == 0 else 'non_zero'
            ).inc()

        event_date = item.get('set_date') or item.get('playlist_date') or item.get('event_date')
        if event_date and isinstance(event_date, str):
            try:
                if 'T' in event_date:
                    event_date = datetime.fromisoformat(event_date.replace('Z', '+00:00').split('.')[0]).date()
                else:
                    event_date = datetime.strptime(event_date, '%Y-%m-%d').date()
            except Exception as e:
                self.logger.warning(f"Could not parse date {event_date}: {e}")
                event_date = None
        elif isinstance(event_date, datetime):
            event_date = event_date.date()
        elif not isinstance(event_date, date):
            event_date = None

        bronze_batch_size_before = len(self.item_batches['bronze_playlists'])
        self.logger.info(
            f"➕ Routing playlist '{playlist_name}' to bronze_playlists batch "
            f"(current size: {bronze_batch_size_before}/{self.batch_size})"
        )
        self.item_batches['bronze_playlists'].append(item)
        self.stats['bronze_playlists_queued'] += 1
        bronze_batch_size_after = len(self.item_batches['bronze_playlists'])
        self.logger.info(
            f"📦 Added to bronze_playlists batch "
            f"(new size: {bronze_batch_size_after}/{self.batch_size}) - CONFIRMED: item added (delta={bronze_batch_size_after - bronze_batch_size_before})"
        )

        silver_playlist = {
            'name': playlist_name,
            'source': source,
            'source_url': item.get('source_url'),
            'playlist_type': item.get('playlist_type') or item.get('event_type'),
            'event_date': event_date,
            'tracklist_count': tracklist_count,
            'scrape_error': scrape_error,
            'last_scrape_attempt': datetime.utcnow(),
            'parsing_version': parsing_version,
            '_raw_item': item
        }
        self.item_batches['playlists'].append(silver_playlist)

        # See ADR-078: flush playlist batch immediately so _playlist_id_map populates before track items
        self.logger.info(
            f"🚀 IMMEDIATE FLUSH: Flushing bronze_playlists to populate _playlist_id_map for '{playlist_name}'"
        )
        await self._flush_batch('bronze_playlists')
        await self._flush_batch('playlists')

    async def _process_playlist_track_item(self, item: Dict[str, Any]):
        """
        Process playlist track item (position in playlist).

        IMPORTANT: This also extracts and queues the underlying track data,
        since playlist_track items contain both track metadata AND position info.

        Args:
            item: Playlist track item
        """
        playlist_name = (item.get('playlist_name') or item.get('setlist_name', '')).strip()
        track_name = item.get('track_name', '').strip()
        artist_name = item.get('artist_name', '').strip()
        position = item.get('position') or item.get('track_order')

        if not playlist_name:
            self.logger.warning(f"Missing playlist/setlist name in playlist_track item: {item.keys()}")
            return
        if not track_name:
            self.logger.warning(f"Missing track_name in playlist_track item: {item.keys()}")
            return
        if position is None:
            self.logger.warning(f"Missing position/track_order in playlist_track item: {item.keys()}")
            return

        # See ADR-078: append position to bronze track ID so repeated plays never collide
        synthetic_track_id = f"{artist_name}::{track_name}#{position}" if artist_name and track_name else None

        bronze_playlist_id = self._playlist_id_map.get(playlist_name)
        if not bronze_playlist_id:
            self.logger.warning(
                f"⚠️ Playlist '{playlist_name}' not found in map "
                f"(map size={len(self._playlist_id_map)}, keys={list(self._playlist_id_map.keys())[:5]}). "
                f"Querying database for fallback..."
            )
            # See ADR-078: fall back to DB playlist lookup when _playlist_id_map missed a flush race
            try:
                if self.connection_pool:
                    async with self.connection_pool.acquire() as conn:
                        bronze_playlist_id = await conn.fetchval("""
                            SELECT id FROM bronze_scraped_playlists
                            WHERE playlist_name = $1
                            ORDER BY scraped_at DESC
                            LIMIT 1
                        """, playlist_name)

                        if bronze_playlist_id:
                            self.logger.info(
                                f"✅ Database fallback succeeded: Found playlist_id={bronze_playlist_id} "
                                f"for playlist_name='{playlist_name}'. Updating map cache."
                            )
                            self._playlist_id_map[playlist_name] = bronze_playlist_id
                        else:
                            self.logger.error(
                                f"❌ Database fallback failed: Playlist '{playlist_name}' not found in "
                                f"bronze_scraped_playlists table. Track will be skipped."
                            )
            except Exception as e:
                self.logger.error(f"❌ Database fallback query failed: {e}")
                import traceback
                self.logger.error(traceback.format_exc())

        await self._process_track_item({
            'track_name': track_name,
            'artist_name': artist_name,
            'source_track_id': synthetic_track_id,
            'data_source': item.get('source') or item.get('data_source', 'playlist_track'),
            'source_url': item.get('source_url', 'unknown'),
            'normalized_title': item.get('normalized_title', track_name.lower().strip()),
            'normalized_artist': item.get('normalized_artist', artist_name.lower().strip()),
            'duration_seconds': item.get('duration_seconds'),
            'bpm': item.get('bpm'),
            'key': item.get('key'),
            'genre': item.get('genre'),
            'release_year': item.get('release_year'),
            'spotify_id': item.get('spotify_id'),
            'musicbrainz_id': item.get('musicbrainz_id'),
            'soundcloud_id': item.get('soundcloud_id'),
            'beatport_id': item.get('beatport_id'),
            'metadata': item.get('metadata'),
            '_bronze_playlist_id': bronze_playlist_id,
            '_track_position': position,
            '_playlist_name': playlist_name
        })

        self.item_batches['playlist_tracks'].append({
            'playlist_name': playlist_name,
            'track_name': track_name,
            'artist_name': artist_name,
            'position': position,
            'source': item.get('source', 'scraped_data')
        })

        if len(self.item_batches['playlist_tracks']) >= self.batch_size:
            await self._flush_batch('playlist_tracks')

    async def _process_adjacency_item(self, item: Dict[str, Any]):
        """
        Process track adjacency item and add to batch.

        Args:
            item: Track adjacency item
        """
        track1 = item.get('track1_name') or item.get('track_1_name', '').strip()
        track2 = item.get('track2_name') or item.get('track_2_name', '').strip()

        if not track1 or not track2 or track1 == track2:
            return

        self.item_batches['song_adjacency'].append({
            'track1_name': track1,
            'track1_artist': item.get('track1_artist') or item.get('track_1_artist', ''),
            'track2_name': track2,
            'track2_artist': item.get('track2_artist') or item.get('track_2_artist', ''),
            'distance': item.get('distance', 1),
            'occurrence_count': item.get('occurrence_count', 1),
            'source_context': item.get('source_context', ''),
            'source_url': item.get('source_url')
        })

        if len(self.item_batches['song_adjacency']) >= self.batch_size:
            await self._flush_batch('song_adjacency')

    def _determine_item_type(self, item: Dict[str, Any]) -> str:
        """
        Determine item type from item data (copied from validation_pipeline.py).

        Args:
            item: Scrapy item

        Returns:
            Item type string
        """
        if 'item_type' in item:
            return item['item_type']

        if hasattr(item, '__class__'):
            class_name = item.__class__.__name__.lower()
            self.logger.debug(f"Item class name: {class_name}")

            if 'artist' in class_name and 'track' not in class_name:
                return 'artist'
            # See ADR-078: detect setlist-track relationship items before generic setlist items
            elif ('setlist' in class_name and 'track' in class_name) or 'setlisttrack' in class_name:
                self.logger.info(f"✓ Detected playlist_track from class name: {class_name}")
                return 'playlist_track'
            elif 'playlistitem' in class_name:
                self.logger.info(f"✓ Detected playlist from PlaylistItem class: {class_name}")
                return 'playlist'
            elif 'track' in class_name and 'adjacency' not in class_name and 'artist' not in class_name:
                return 'track'
            elif 'setlist' in class_name or 'enhancedsetlist' in class_name:
                self.logger.debug(f"Detected setlist from class name: {class_name}")
                return 'setlist'
            elif 'adjacency' in class_name:
                return 'track_adjacency'
            elif 'trackartist' in class_name:
                return 'track_artist'

        if 'artist_name' in item and 'track_name' not in item and 'setlist_name' not in item and 'name' not in item:
            return 'artist'
        elif 'track_name' in item or 'title' in item:
            if 'track1_name' in item or 'track2_name' in item:
                return 'track_adjacency'
            elif 'artist_role' in item:
                return 'track_artist'
            elif 'setlist_name' in item and 'track_order' in item:
                self.logger.info(f"✓ Detected playlist_track from fields: setlist_name + track_order")
                return 'playlist_track'
            else:
                return 'track'
        elif 'name' in item and 'source' in item and ('total_tracks' in item or 'tracklist_count' in item or 'dj_name' in item):
            self.logger.info(f"✓ Detected playlist from fields: name + source + total_tracks/dj_name")
            return 'playlist'
        elif 'setlist_name' in item or ('name' in item and 'dj_artist_name' in item):
            self.logger.debug(f"Detected setlist from fields: setlist_name or name+dj_artist_name")
            return 'setlist'
        elif 'playlist_name' in item and 'position' in item:
            return 'playlist_track'

        return 'unknown'

    async def _flush_batch(self, batch_type: str):
        """
        Flush a specific batch to database.

        For medallion architecture:
        - Bronze batches return bronze_ids for FK linkage
        - Silver batches use bronze_ids if available

        Args:
            batch_type: Type of batch to flush
        """
        batch = self.item_batches[batch_type]
        if not batch:
            self.logger.debug(f"Skipping empty batch: {batch_type}")
            return

        table_map = {
            'bronze_tracks': 'bronze_scraped_tracks',
            'bronze_playlists': 'bronze_scraped_playlists',
            'artists': 'bronze_scraped_artists',
            'tracks': 'silver_enriched_tracks',
            'playlists': 'silver_enriched_playlists',
            'playlist_tracks': 'silver_playlist_tracks',
            'song_adjacency': 'song_adjacency'
        }
        target_table = table_map.get(batch_type, batch_type)

        self.logger.info(
            f"📤 Flushing {len(batch)} {batch_type} items to {target_table}..."
        )

        try:
            if not self.connection_pool:
                raise RuntimeError("Connection pool not initialized")
            committed_summary = None
            async with self.connection_pool.acquire() as conn:
                async with conn.transaction():
                    if batch_type == 'bronze_tracks':
                        results, skipped_count, error_count = await self._insert_bronze_tracks_batch(conn, batch)
                        committed_summary = (
                            'bronze_tracks_written', len(results),
                            f"✓ Inserted {len(results)} tracks to bronze layer "
                            f"(skipped={skipped_count}, errors={error_count})",
                        )
                    elif batch_type == 'bronze_playlists':
                        results = await self._insert_bronze_playlists_batch(conn, batch)
                        committed_summary = (
                            'bronze_playlists_written', len(results),
                            f"✓ Inserted {len(results)} playlists to bronze layer (total)",
                        )
                    elif batch_type == 'artists':
                        await self._insert_artists_batch(conn, batch)
                    elif batch_type == 'tracks':
                        await self._insert_songs_batch(conn, batch)
                    elif batch_type == 'playlists':
                        await self._insert_playlists_batch(conn, batch)
                    elif batch_type == 'playlist_tracks':
                        await self._insert_playlist_tracks_batch(conn, batch)
                    elif batch_type == 'song_adjacency':
                        await self._insert_song_adjacency_batch(conn, batch)

            # See ADR-078: BRZ1 log bronze row counts only after commit using format parsed by scraper API
            if committed_summary:
                stat_key, written, summary_line = committed_summary
                self.stats[stat_key] += written
                self.logger.info(summary_line)
                if batch_type == 'bronze_tracks':
                    for result in results:
                        result['item']['_bronze_id'] = result['bronze_id']
            self.stats['records_written'] += len(batch)
            self.logger.info(
                f"✅ Successfully flushed {len(batch)} {batch_type} items to {target_table} "
                f"(records written, all tables: {self.stats['records_written']})"
            )
            self.item_batches[batch_type] = []

        except Exception as e:
            self.logger.error(f"❌ Error flushing {batch_type} batch to {target_table}: {e}")
            import traceback
            self.logger.error(traceback.format_exc())
            raise

    async def _insert_bronze_tracks_batch(self, conn, batch: List[Dict[str, Any]]):
        """
        Insert raw track data to bronze_scraped_tracks (medallion layer 1).

        Preserves complete raw item data in raw_json for replay capability.
        Returns (rows, skipped_count, error_count); rows hold the bronze IDs for linking
        to the silver layer.

        BRZ1: each row's statements run in their own savepoint (a nested transaction), so a
        bad row rolls back alone and the batch transaction still commits the good rows. A
        playlist that loses a track row this way is flagged incomplete (see
        _flag_incomplete_playlists) rather than left looking complete.
        """
        import json

        results = []
        skipped_count = 0
        error_count = 0
        failed_positions: Dict[Any, List[Any]] = {}

        for idx, item in enumerate(batch):
            try:
                source = item.get('data_source') or item.get('source') or item.get('platform') or 'unknown'
                source_url = item.get('source_url', 'unknown')
                source_track_id = item.get('source_track_id') or item.get('track_id')
                scraper_version = item.get('scraper_version', 'v1.0.0')

                artist_name = item.get('artist_name', '').strip()
                track_title = item.get('track_name') or item.get('title', '')

                bronze_playlist_id = item.get('_bronze_playlist_id')
                track_position = item.get('_track_position')

                if track_position is not None and bronze_playlist_id is None:
                    playlist_name = item.get('_playlist_name')
                    if playlist_name:
                        bronze_playlist_id = self._playlist_id_map.get(playlist_name)
                        if not bronze_playlist_id:
                            try:
                                async with conn.transaction():  # See ADR-078: isolate bronze playlist lookup in savepoint so errors cannot abort batch
                                    bronze_playlist_id = await conn.fetchval("""
                                        SELECT id FROM bronze_scraped_playlists
                                        WHERE playlist_name = $1
                                        ORDER BY scraped_at DESC
                                        LIMIT 1
                                    """, playlist_name)
                                if bronze_playlist_id:
                                    self.logger.info(
                                        f"✅ Flush-time database fallback: Found playlist_id={bronze_playlist_id} "
                                        f"for playlist_name='{playlist_name}'"
                                    )
                                    self._playlist_id_map[playlist_name] = bronze_playlist_id
                                else:
                                    self.logger.error(
                                        f"❌ Flush-time fallback failed: Playlist '{playlist_name}' not found in database"
                                    )
                            except Exception as e:
                                self.logger.error(f"❌ Flush-time database query failed: {e}")
                        else:
                            self.logger.info(
                                f"✅ Flush-time map lookup: Found playlist_id={bronze_playlist_id} for '{playlist_name}'"
                            )

                if not source_track_id:
                    if artist_name and track_title:
                        source_track_id = f"{artist_name}::{track_title}"
                        self.logger.debug(
                            f"Bronze track #{idx}: Generated synthetic source_track_id='{source_track_id}'"
                        )
                    else:
                        self.logger.warning(
                            f"⚠️ Bronze track #{idx}: Cannot generate source_track_id - missing artist_name or track_title",
                            extra={
                                'source': source,
                                'artist_name': artist_name,
                                'track_title': track_title
                            }
                        )
                        skipped_count += 1
                        continue

                if source == 'unknown':
                    self.logger.debug(
                        f"Bronze track #{idx}: Using default source='unknown' (missing data_source/source/platform)"
                    )
                if source_url == 'unknown':
                    self.logger.debug(
                        f"Bronze track #{idx}: Using default source_url='unknown'"
                    )

                try:
                    raw_json = _bronze_raw_json(item)
                except (TypeError, ValueError) as e:
                    self.logger.error(
                        f"❌ Failed to serialize item #{idx} to JSON: {e}",
                        extra={'item_keys': list(item.keys())}
                    )
                    error_count += 1
                    continue


                if not artist_name:
                    self.logger.debug(f"Bronze track #{idx}: Missing artist_name")
                if not track_title:
                    self.logger.warning(
                        f"⚠️ Bronze track #{idx}: Missing track_title (track_name AND title are both empty)",
                        extra={'source': source, 'source_track_id': source_track_id}
                    )

                if bronze_playlist_id or track_position:
                    self.logger.info(
                        f"🔗 Bronze track #{idx} has playlist context: "
                        f"playlist_id={bronze_playlist_id}, position={track_position}, "
                        f"artist='{artist_name}', title='{track_title}'"
                    )

                # See ADR-078: BRZ1 isolate per-row bronze track inserts in savepoints
                async with conn.transaction():
                    bronze_id = await conn.fetchval("""
                        INSERT INTO bronze_scraped_tracks (
                            source, source_url, source_track_id, scraper_version,
                            raw_json, artist_name, track_title, playlist_id, position
                        )
                        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
                        ON CONFLICT (source, source_url, source_track_id) DO UPDATE SET
                            raw_json = EXCLUDED.raw_json,
                            artist_name = EXCLUDED.artist_name,
                            track_title = EXCLUDED.track_title,
                            playlist_id = COALESCE(EXCLUDED.playlist_id, bronze_scraped_tracks.playlist_id),
                            position = COALESCE(EXCLUDED.position, bronze_scraped_tracks.position),
                            scraped_at = NOW()
                        RETURNING id
                    """, source, source_url, source_track_id, scraper_version, raw_json, artist_name, track_title,
                         bronze_playlist_id, track_position)

                results.append({'item': item, 'bronze_id': bronze_id})

                self.logger.debug(
                    f"✓ Bronze track inserted: {artist_name} - {track_title} (bronze_id={bronze_id})"
                )

            except Exception as e:
                error_count += 1
                if item.get('_track_position') is not None:
                    failed_playlist_id = (item.get('_bronze_playlist_id')
                                          or self._playlist_id_map.get(item.get('_playlist_name')))
                    failed_positions.setdefault(failed_playlist_id, []).append(item.get('_track_position'))
                self.logger.error(
                    f"❌ Error inserting bronze track #{idx} "
                    f"({item.get('artist_name')} - {item.get('track_name') or item.get('title')}, "
                    f"position={item.get('_track_position')}): {e}; row not saved",
                    extra={
                        'artist_name': item.get('artist_name'),
                        'track_title': item.get('track_name') or item.get('title'),
                        'source': item.get('data_source'),
                        'error': str(e)
                    },
                    exc_info=True
                )

        if failed_positions:
            await self._flag_incomplete_playlists(conn, failed_positions)
        return results, skipped_count, error_count

    async def _flag_incomplete_playlists(self, conn, failed_positions: Dict[Any, List[Any]]):
        """
        BRZ1: mark bronze playlists that lost a track row in this batch.

        Playlist-level behaviour: the playlist row and its good track rows stay in bronze
        (raw evidence, and a re-scrape can complete them), but the playlist is not left
        looking complete. Its raw_json gains
        ``bronze_incomplete: {reason: 'track_insert_failed', failed_positions: [...]}``
        and an error is logged. The missing position is also a gap that the bronze -> silver
        ingest already rejects. A re-scrape of the playlist rewrites raw_json, which clears
        the flag. raw_json that is not a JSON object is kept under ``raw``.
        """
        import json

        for playlist_id, positions in failed_positions.items():
            if playlist_id is None:
                self.logger.error(
                    f"❌ Bronze track rows at positions {sorted(positions)} failed and have no playlist id; "
                    f"their playlist cannot be flagged incomplete"
                )
                continue
            marker = json.dumps({'bronze_incomplete': {
                'reason': 'track_insert_failed', 'failed_positions': sorted(positions),
            }})
            try:
                async with conn.transaction():  # See ADR-078: isolate per-row bronze playlist inserts in savepoints
                    await conn.execute("""
                        UPDATE bronze_scraped_playlists
                        SET raw_json = (CASE WHEN jsonb_typeof(raw_json) = 'object' THEN raw_json
                                             ELSE jsonb_build_object('raw', raw_json) END) || $2::jsonb
                        WHERE id = $1
                    """, playlist_id, marker)
                self.stats['bronze_playlists_incomplete'] += 1
                self.logger.error(
                    f"❌ Playlist {playlist_id} is incomplete in bronze: track rows at positions "
                    f"{sorted(positions)} could not be saved; flagged bronze_incomplete"
                )
            except Exception as e:
                self.logger.error(f"❌ Could not flag bronze playlist {playlist_id} incomplete: {e}")

    async def _insert_bronze_playlists_batch(self, conn, batch: List[Dict[str, Any]]):
        """
        Insert raw playlist data to bronze_scraped_playlists (medallion layer 1).

        Preserves complete raw item data in raw_json for replay capability.
        Returns list of bronze IDs for linking to silver layer.
        """
        import json

        self.logger.info(f"🔍 _insert_bronze_playlists_batch called with {len(batch)} items")
        results = []
        for idx, item in enumerate(batch):
            self.logger.info(f"🔍 Processing bronze playlist #{idx+1}/{len(batch)}: {item.get('name') or item.get('setlist_name')}")
            source = item.get('data_source') or item.get('source') or item.get('platform') or 'unknown'
            source_url, source_playlist_id = _bronze_playlist_identity(item)
            scraper_version = item.get('scraper_version', 'v1.0.0')

            raw_json = _bronze_raw_json(item)

            playlist_name = item.get('setlist_name') or item.get('name', '')
            artist_name = self._extract_artist_from_playlist_name(playlist_name)
            event_name = item.get('event_name')

            event_date = item.get('set_date') or item.get('playlist_date') or item.get('event_date')
            if event_date and isinstance(event_date, str):
                try:
                    if 'T' in event_date:
                        event_date = datetime.fromisoformat(event_date.replace('Z', '+00:00').split('.')[0]).date()
                    else:
                        event_date = datetime.strptime(event_date, '%Y-%m-%d').date()
                except Exception:
                    event_date = None
            elif isinstance(event_date, datetime):
                event_date = event_date.date()

            self.logger.info(f"🔍 Executing INSERT for playlist: source={source}, url={source_url}, name={playlist_name}")
            bronze_id = await conn.fetchval("""
                INSERT INTO bronze_scraped_playlists (
                    source, source_url, source_playlist_id, scraper_version,
                    raw_json, playlist_name, artist_name, event_name, event_date
                )
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
                ON CONFLICT (source, source_url, source_playlist_id) DO UPDATE SET
                    raw_json = EXCLUDED.raw_json,
                    playlist_name = EXCLUDED.playlist_name,
                    artist_name = EXCLUDED.artist_name,
                    event_name = EXCLUDED.event_name,
                    event_date = EXCLUDED.event_date,
                    scraped_at = NOW()
                RETURNING id
            """, source, source_url, source_playlist_id, scraper_version, raw_json,
                 playlist_name, artist_name, event_name, event_date)

            self.logger.info(f"✅ Successfully inserted playlist to bronze layer: bronze_id={bronze_id}, name={playlist_name}")
            results.append({'item': item, 'bronze_id': bronze_id})

            self._current_bronze_playlist_id = bronze_id
            self._playlist_id_map[playlist_name] = bronze_id
            item['_bronze_id'] = bronze_id
            self.logger.info(
                f"🔗 Stored playlist context: playlist_name='{playlist_name}' -> bronze_id={bronze_id} "
                f"(current_bronze_playlist_id updated, map size={len(self._playlist_id_map)})"
            )

        return results

    async def _insert_artists_batch(self, conn, batch: List[Dict[str, Any]]):
        """Insert artists batch to bronze_scraped_artists (medallion architecture)."""
        import json

        records = []
        for item in batch:
            source = item.get('data_source') or item.get('source') or item.get('platform') or 'unknown'
            source_url = item.get('source_url', 'unknown')
            source_artist_id = item.get('source_artist_id') or item.get('spotify_id') or item.get('apple_music_id') or item.get('soundcloud_id') or item.get('name')
            scraper_version = item.get('scraper_version', 'v1.0.0')
            raw_json = json.dumps(item, default=str)
            artist_name = item.get('name', '')
            records.append((source, source_url, source_artist_id, scraper_version, raw_json, artist_name))

        await conn.executemany("""
            INSERT INTO bronze_scraped_artists (
                source, source_url, source_artist_id, scraper_version,
                raw_json, artist_name
            )
            VALUES ($1, $2, $3, $4, $5, $6)
            ON CONFLICT (source, source_artist_id) DO UPDATE SET
                source_url = EXCLUDED.source_url,
                scraper_version = EXCLUDED.scraper_version,
                raw_json = EXCLUDED.raw_json,
                artist_name = EXCLUDED.artist_name,
                scraped_at = NOW()
        """, records)

    async def _insert_songs_batch(self, conn, batch: List[Dict[str, Any]]):
        """
        Insert tracks batch to silver_enriched_tracks (medallion architecture).

        MEDALLION SCHEMA: Writes to silver_enriched_tracks with:
        - bronze_id FK linking to bronze_scraped_tracks
        - Required validation fields
        - Denormalized artist_name

        Args:
            batch: List of silver layer track items (with _raw_item reference for bronze_id)
        """
        valid_items = []
        skipped_count = 0

        for idx, item in enumerate(batch):
            bronze_id = item.get('_raw_item', {}).get('_bronze_id')
            if not bronze_id:
                self.logger.error(
                    f"❌ Silver track #{idx}: Missing bronze_id FK reference! "
                    f"Cannot link to bronze layer. Track: {item.get('artist_name')} - {item.get('track_name') or item.get('title')}",
                    extra={
                        'artist_name': item.get('artist_name'),
                        'track_title': item.get('track_name') or item.get('title'),
                        'has_raw_item': '_raw_item' in item,
                        'raw_item_keys': list(item.get('_raw_item', {}).keys()) if '_raw_item' in item else None
                    }
                )
                skipped_count += 1
                continue

            artist_name = item.get('artist_name') or 'Unknown Artist'
            track_title = item.get('track_name') or item.get('title')

            if not track_title:
                self.logger.warning(
                    f"⚠️ Silver track #{idx}: Missing track_title (bronze_id={bronze_id})",
                    extra={'bronze_id': bronze_id, 'artist_name': artist_name}
                )
                skipped_count += 1
                continue

            missing_enrichment = []
            if not item.get('spotify_id'):
                missing_enrichment.append('spotify_id')
            if not item.get('bpm'):
                missing_enrichment.append('bpm')
            if not item.get('key') and not item.get('musical_key'):
                missing_enrichment.append('key')
            if item.get('energy') is None:
                missing_enrichment.append('energy')

            if missing_enrichment:
                self.logger.debug(
                    f"Silver track '{artist_name} - {track_title}': Missing enrichment fields: {', '.join(missing_enrichment)}"
                )

            valid_items.append(item)

        if skipped_count > 0:
            self.logger.warning(f"⚠️ Skipped {skipped_count} silver tracks due to missing bronze_id or track_title")

        if not valid_items:
            self.logger.error("❌ No valid silver tracks to insert! All items were skipped.")
            return

        try:
            await conn.executemany("""
                INSERT INTO silver_enriched_tracks (
                    bronze_id, artist_name, track_title, spotify_id, isrc, release_date, duration_ms,
                    bpm, key, genre, energy, valence, danceability,
                    validation_status, data_quality_score, enrichment_metadata
                )
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
            """, [
                (
                    item.get('_raw_item', {}).get('_bronze_id'),
                    item.get('artist_name') or 'Unknown Artist',
                    item.get('track_name') or item.get('title'),
                    item.get('spotify_id'),
                    item.get('isrc'),
                    None,
                    int(item.get('duration_ms', 0)) if item.get('duration_ms') else None,
                    float(item.get('bpm', 0)) if item.get('bpm') else None,
                    item.get('key') or item.get('musical_key'),
                    [item.get('genre')] if item.get('genre') else None,
                    float(item.get('energy', 0)) if item.get('energy') is not None else None,
                    float(item.get('valence', 0)) if item.get('valence') is not None else None,
                    float(item.get('danceability', 0)) if item.get('danceability') is not None else None,
                    'valid',
                    self._calculate_quality_score(item),
                    '{}'
                ) for item in valid_items
            ])

            self.logger.info(f"✓ Inserted {len(valid_items)} silver tracks (skipped={skipped_count})")

        except Exception as e:
            self.logger.error(
                f"❌ Failed to insert silver tracks batch: {e}",
                extra={
                    'batch_size': len(valid_items),
                    'error': str(e)
                },
                exc_info=True
            )
            raise

    def _calculate_quality_score(self, item: Dict[str, Any]) -> float:
        """Calculate data quality score based on field completeness (0.00-1.00)."""
        score = 0.0
        if item.get('track_name') or item.get('title'):
            score += 0.20
        if item.get('artist_name'):
            score += 0.20
        if item.get('bpm'):
            score += 0.10
        if item.get('key') or item.get('musical_key'):
            score += 0.10
        if item.get('energy') is not None:
            score += 0.10
        if item.get('spotify_id'):
            score += 0.10
        if item.get('genre'):
            score += 0.05
        if item.get('duration_ms'):
            score += 0.05
        if item.get('valence') is not None:
            score += 0.05
        if item.get('danceability') is not None:
            score += 0.05
        return min(1.0, score)

    def _extract_artist_from_playlist_name(self, playlist_name: str) -> str:
        """
        Extract artist/DJ name from playlist name.

        Common patterns:
        - "2009-04-25 - John B @ Luxor, Arnhem (John B Podcast 066)"
        - "2015-02-13 - Annie Mac, Axwell & Ingrosso - Mash Up"

        Returns artist name or "Unknown DJ" if parsing fails.
        """
        try:
            parts = playlist_name.split(' - ', 2)
            if len(parts) >= 2:
                artist_part = parts[1]
                if ' @ ' in artist_part:
                    artist_part = artist_part.split(' @ ')[0]
                elif '(' in artist_part:
                    artist_part = artist_part.split('(')[0]

                artist_name = artist_part.strip()
                if artist_name:
                    return artist_name
        except Exception:
            pass
        return "Unknown DJ"

    def _calculate_playlist_quality_score(self, item: Dict[str, Any]) -> float:
        """Calculate playlist quality score based on completeness (0.00-1.00)."""
        score = 0.0
        if item.get('name'):
            score += 0.30
        if item.get('tracklist_count', 0) > 0:
            score += 0.30
        if item.get('source'):
            score += 0.15
        if item.get('event_date'):
            score += 0.15
        if item.get('source_url'):
            score += 0.05
        if item.get('playlist_type'):
            score += 0.05
        return min(1.0, score)

    async def _insert_playlists_batch(self, conn, batch: List[Dict[str, Any]]):
        """
        Insert playlists batch to silver_enriched_playlists (medallion architecture).

        MEDALLION SCHEMA: Writes to silver_enriched_playlists with:
        - bronze_id FK linking to bronze_scraped_playlists
        - Required validation fields
        - Denormalized artist_name

        NOTE: Artist name is extracted from playlist name as a temporary solution.
        TODO: Update spiders to extract artist_name/dj_name as a separate field.

        Args:
            batch: List of silver layer playlist items (with _raw_item reference for bronze_id)
        """
        await conn.executemany("""
            INSERT INTO silver_enriched_playlists (
                bronze_id, playlist_name, artist_name, event_date, track_count,
                validation_status, data_quality_score, enrichment_metadata
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        """, [
            (
                item.get('_raw_item', {}).get('_bronze_id'),
                item.get('name'),
                self._extract_artist_from_playlist_name(item.get('name', '')),
                item.get('event_date'),
                item.get('tracklist_count', 0),
                'valid' if item.get('tracklist_count', 0) > 0 else 'failed',
                self._calculate_playlist_quality_score(item),
                '{}'
            ) for item in batch
        ])

    async def _insert_playlist_tracks_batch(self, conn, batch: List[Dict[str, Any]]):
        """
        Insert playlist tracks batch to silver_playlist_tracks (medallion architecture).

        MEDALLION SCHEMA: Writes to silver_playlist_tracks using UUID foreign keys.
        Requires playlists and tracks to exist in medallion tables first.
        """
        success_count = 0
        missing_playlist_count = 0
        missing_track_count = 0
        error_count = 0

        for idx, item in enumerate(batch):
            try:
                playlist_name = item.get('playlist_name') or item.get('setlist_name')
                if not playlist_name:
                    self.logger.warning(
                        f"❌ Playlist track #{idx}: Missing playlist_name/setlist_name",
                        extra={'item_keys': list(item.keys())}
                    )
                    error_count += 1
                    continue

                position = item.get('position') or item.get('track_order')
                if position is None:
                    self.logger.warning(
                        f"❌ Playlist track #{idx}: Missing position/track_order for playlist '{playlist_name}'",
                        extra={'playlist_name': playlist_name, 'item_keys': list(item.keys())}
                    )
                    error_count += 1
                    continue

                track_name = item.get('track_name')
                artist_name = item.get('artist_name', 'Unknown Artist')

                if not track_name:
                    self.logger.warning(
                        f"❌ Playlist track #{idx}: Missing track_name (playlist='{playlist_name}', position={position})"
                    )
                    error_count += 1
                    continue

                playlist_result = await conn.fetchrow(
                    "SELECT id FROM silver_enriched_playlists WHERE playlist_name = $1 LIMIT 1",
                    playlist_name
                )

                if not playlist_result:
                    self.logger.warning(
                        f"⚠️ Playlist track #{idx}: Playlist not found in silver_enriched_playlists: '{playlist_name}'",
                        extra={
                            'playlist_name': playlist_name,
                            'track_name': track_name,
                            'position': position
                        }
                    )
                    missing_playlist_count += 1
                    continue

                track_result = await conn.fetchrow(
                    "SELECT id FROM silver_enriched_tracks WHERE track_title = $1 AND artist_name = $2 LIMIT 1",
                    track_name,
                    artist_name
                )

                if not track_result:
                    self.logger.warning(
                        f"⚠️ Playlist track #{idx}: Track not found in silver_enriched_tracks: '{artist_name} - {track_name}'",
                        extra={
                            'playlist_name': playlist_name,
                            'artist_name': artist_name,
                            'track_name': track_name,
                            'position': position
                        }
                    )
                    missing_track_count += 1
                    continue

                await conn.execute("""
                    INSERT INTO silver_playlist_tracks (playlist_id, track_id, position, cue_time_ms)
                    VALUES ($1, $2, $3, $4)
                    ON CONFLICT (playlist_id, track_id, position) DO UPDATE SET
                        cue_time_ms = EXCLUDED.cue_time_ms
                """,
                    playlist_result['id'],
                    track_result['id'],
                    position,
                    item.get('cue_time_ms')
                )

                success_count += 1
                self.logger.debug(
                    f"✓ Playlist track inserted: '{playlist_name}' position {position}: {artist_name} - {track_name}"
                )

            except Exception as e:
                error_count += 1
                self.logger.error(
                    f"❌ Error inserting playlist track #{idx}: {e}",
                    extra={
                        'playlist_name': item.get('playlist_name') or item.get('setlist_name'),
                        'track_name': item.get('track_name'),
                        'artist_name': item.get('artist_name'),
                        'position': item.get('position') or item.get('track_order'),
                        'error': str(e)
                    },
                    exc_info=True
                )

        self.logger.info(
            f"✓ Inserted {success_count} playlist tracks "
            f"(missing_playlist={missing_playlist_count}, missing_track={missing_track_count}, errors={error_count})"
        )

    async def _insert_song_adjacency_batch(self, conn, batch: List[Dict[str, Any]]):
        """
        Insert track adjacency batch (transitions/edges) to song_adjacency table.

        Handles EnhancedTrackAdjacencyItem objects yielded by spiders.

        Args:
            conn: Database connection
            batch: List of adjacency item dicts
        """
        self.logger.info(f"🔍 Processing {len(batch)} song_adjacency items for insertion")

        adjacencies_with_ids = []
        skipped_count = 0

        for idx, item in enumerate(batch):
            try:
                track1_name = item.get('track_1_name') or item.get('track1_name') or item.get('source_track_name', '').strip()
                track2_name = item.get('track_2_name') or item.get('track2_name') or item.get('target_track_name', '').strip()

                if not track1_name or not track2_name:
                    self.logger.warning(
                        f"⚠️ Adjacency #{idx}: Missing track names (track1='{track1_name}', track2='{track2_name}')"
                    )
                    skipped_count += 1
                    continue

                track1_result = await conn.fetchrow(
                    "SELECT id FROM silver_enriched_tracks WHERE track_title = $1 LIMIT 1",
                    track1_name
                )
                track2_result = await conn.fetchrow(
                    "SELECT id FROM silver_enriched_tracks WHERE track_title = $1 LIMIT 1",
                    track2_name
                )

                if track1_result and track2_result:
                    source_track_id = track1_result['id']
                    target_track_id = track2_result['id']

                    occurrence_count = item.get('occurrence_count', 1)
                    distance = item.get('distance', 1)
                    weight = 1.0 / float(distance) if distance > 0 else 1.0
                    source = item.get('data_source') or item.get('source', 'scraped')

                    adjacencies_with_ids.append({
                        'source_track_id': source_track_id,
                        'target_track_id': target_track_id,
                        'occurrence_count': occurrence_count,
                        'weight': weight,
                        'source': source
                    })

                    self.logger.debug(
                        f"✓ Adjacency #{idx}: {track1_name} → {track2_name} "
                        f"(distance={distance}, weight={weight:.3f})"
                    )
                else:
                    skipped_count += 1
                    if not track1_result:
                        self.logger.debug(f"Track not found in silver_enriched_tracks: '{track1_name}'")
                    if not track2_result:
                        self.logger.debug(f"Track not found in silver_enriched_tracks: '{track2_name}'")

            except Exception as e:
                skipped_count += 1
                self.logger.error(
                    f"❌ Error processing adjacency #{idx}: {e}",
                    extra={
                        'track1_name': item.get('track_1_name') or item.get('track1_name'),
                        'track2_name': item.get('track_2_name') or item.get('track2_name'),
                        'error': str(e)
                    },
                    exc_info=True
                )

        if adjacencies_with_ids:
            self.logger.info(
                f"✅ Inserting {len(adjacencies_with_ids)} song_adjacency records "
                f"({skipped_count} skipped due to missing tracks)"
            )

            try:
                await conn.executemany("""
                    INSERT INTO song_adjacency (
                        source_track_id, target_track_id, occurrence_count, weight, source
                    )
                    VALUES ($1, $2, $3, $4, $5)
                    ON CONFLICT (source_track_id, target_track_id) DO UPDATE SET
                        occurrence_count = song_adjacency.occurrence_count + EXCLUDED.occurrence_count,
                        weight = (song_adjacency.weight * song_adjacency.occurrence_count +
                                  EXCLUDED.weight * EXCLUDED.occurrence_count) /
                                 (song_adjacency.occurrence_count + EXCLUDED.occurrence_count),
                        updated_at = CURRENT_TIMESTAMP
                """, [
                    (
                        item['source_track_id'],
                        item['target_track_id'],
                        item['occurrence_count'],
                        item['weight'],
                        item['source']
                    ) for item in adjacencies_with_ids
                ])

                self.logger.info(f"✓ Successfully inserted {len(adjacencies_with_ids)} song_adjacency records")

            except Exception as e:
                if 'undefinedtableerror' in str(e).lower() or 'relation "song_adjacency" does not exist' in str(e).lower():
                    self.logger.warning(f"song_adjacency table does not exist (legacy table replaced by transitions); skipping")
                else:
                    self.logger.error(
                        f"❌ Failed to insert song_adjacency batch: {e}",
                        extra={'batch_size': len(adjacencies_with_ids)},
                        exc_info=True
                    )
                    raise
        else:
            self.logger.warning(
                f"⚠️ No song_adjacency records inserted! {skipped_count} items skipped (tracks not found in DB)"
            )

    async def flush_all_batches(self):
        """
        Flush all batches to database in dependency order.

        Thread-safe via async lock to prevent concurrent flushes
        from periodic task and manual flush calls.

        Each batch flush is wrapped in try-except to ensure one failing
        batch doesn't prevent other batches from being persisted.

        IMPORTANT: Flush order matters for medallion architecture!
        Bronze layer MUST be flushed before silver to establish FK linkage.

        Flush order:
        1. Bronze layer (raw data, returns bronze_ids)
        2. Legacy/lookup tables (artists)
        3. Silver layer (enriched data, references bronze_ids)
        4. Junction tables (playlist_tracks)
        5. Track adjacency (song_adjacency, explicit spider yields)
        """
        # See ADR-078: enforce strict FK flush order (bronze playlists -> bronze tracks -> artists -> silver -> junctions)
        flush_order = [
            'bronze_playlists',
            'bronze_tracks',
            'artists',
            'tracks',
            'playlists',
            'playlist_tracks',
            'song_adjacency'
        ]

        for batch_type in flush_order:
            if batch_type not in self.item_batches:
                continue

            try:
                # See ADR-078: shield batch flush from task cancellation to preserve data persistence
                await asyncio.shield(self._flush_batch(batch_type))
            except asyncio.CancelledError:
                self.logger.warning(f"⚠️ Flush of {batch_type} batch was cancelled - batch may be incomplete")
            except (GeneratorExit, KeyboardInterrupt, SystemExit):
                raise
            except Exception as e:
                self.logger.error(f"Error flushing {batch_type} batch (continuing with other batches): {e}")
                import traceback
                self.logger.error(traceback.format_exc())
                self.item_batches[batch_type] = []

    def close_spider(self, spider: Spider):
        """
        Clean up when spider closes and log persistence statistics.

        Flushes remaining batches and closes connection pool directly on the event loop.

        Args:
            spider: Spider instance
        """
        self.logger.info("=" * 80)
        self.logger.info("🔄 close_spider called - stopping flush thread and performing final cleanup...")
        self.logger.info("=" * 80)
        try:
            with self._flushing_lock:
                total_pending = sum(len(batch) for batch in self.item_batches.values())
                for batch_type, batch in self.item_batches.items():
                    if batch:
                        self.logger.info(f"  📦 Pending {batch_type}: {len(batch)} items")
                self.logger.info(f"  📊 Total pending items across all batches: {total_pending}")

            if self.flush_thread and self.flush_thread.is_alive():
                self.logger.info("Stopping periodic flush thread...")
                self._stop_flushing.set()
                self.flush_thread.join(timeout=5.0)
                if self.flush_thread.is_alive():
                    self.logger.warning("Periodic flush thread did not stop gracefully")
                else:
                    self.logger.info("✓ Periodic flush thread stopped")

            if self._persistent_loop and not self._persistent_loop.is_closed():
                if self.connection_pool:
                    def _run_coro_safely(coro):
                        try:
                            return self._persistent_loop.run_until_complete(coro)
                        except RuntimeError:
                            # See ADR-078: run final flush in helper thread when Scrapy/Twisted already owns the thread event loop
                            import concurrent.futures
                            with concurrent.futures.ThreadPoolExecutor(max_workers=1) as ex:
                                return ex.submit(lambda: self._persistent_loop.run_until_complete(coro)).result()

                    try:
                        self.logger.info("Flushing remaining batches in persistent event loop...")
                        _run_coro_safely(self.flush_all_batches())
                        self.logger.info("✓ All batches flushed successfully")
                    except Exception as e:
                        self.logger.error(f"❌ Error during final flush: {e}")

                    try:
                        self.logger.info("Closing database connection pool...")
                        _run_coro_safely(self.connection_pool.close())
                        self.logger.info("✓ Database connection pool closed successfully")
                    except Exception as e:
                        self.logger.error(f"Error closing connection pool: {e}")

                self._persistent_loop.close()
                self.logger.info("✓ Persistent event loop closed")
            else:
                self.logger.warning("⚠️ No active persistent loop - skipping final flush")

            self.logger.info("=" * 80)
            self.logger.info("PERSISTENCE PIPELINE STATISTICS")
            self.logger.info("=" * 80)
            self.logger.info(f"  Spider: {spider.name}")
            self.logger.info(f"  Total items processed: {self.stats['total_items']}")
            # See ADR-078: keep stats log labels in sync with unified_scraper_api._extract_stats parser
            self.logger.info(f"  Bronze playlists queued: {self.stats['bronze_playlists_queued']}")
            self.logger.info(f"  Bronze playlists written: {self.stats['bronze_playlists_written']}")
            self.logger.info(f"  Bronze tracks queued: {self.stats['bronze_tracks_queued']}")
            self.logger.info(f"  Bronze tracks written: {self.stats['bronze_tracks_written']}")
            self.logger.info(f"  Bronze playlists flagged incomplete: {self.stats['bronze_playlists_incomplete']}")
            self.logger.info(f"  Pipeline records written (all tables): {self.stats['records_written']}")
            self.logger.info(f"  ❌ Items failed: {self.stats['failed_items']}")
            self.logger.info(f"  🚨 Silent failures detected: {self.stats.get('silent_failures', 0)}")

            if self.stats['total_items'] > 0:
                persistence_rate = (self.stats['records_written'] / self.stats['total_items']) * 100
                self.logger.info(f"  📈 Persistence success rate: {persistence_rate:.2f}%")

            if self.stats['items_by_type']:
                self.logger.info("")
                self.logger.info("  Items by type:")
                for item_type, count in self.stats['items_by_type'].items():
                    self.logger.info(f"    {item_type}: {count}")

            self.logger.info("=" * 80)
            self.logger.info("✓ Persistence pipeline closed successfully")

        except Exception as e:
            self.logger.error(f"❌ Error closing persistence pipeline: {e}")
