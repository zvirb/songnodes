"""
SN-T05 supersedes MDB1 because silver writes moved out of PersistencePipeline
to services/common/datalayer/ingest.py.

MixesDB positioned tracks (EnhancedSetlistTrackItem) still write to
bronze_scraped_tracks with non-null IDs and playlist FKs, while standalone
EnhancedTrackItem yields are skipped and zero INSERT INTO silver_enriched_tracks
statements are executed—even when bronze batches flush mid-run (batch_size=3).
"""
import pytest

from scrapers.pipelines.persistence_pipeline import PersistencePipeline
from scrapers.tests.test_persistence_bronze_every_track import (
    PLAYLISTS,
    FakePool,
    _spider_yield_order,
)


class RecordingPool(FakePool):
    def __init__(self):
        super().__init__()
        self.silver_rows = []
        self.silver_queries = []
        conn = self.conn

        def _record_if_silver(query, rows=None):
            if 'silver_enriched_tracks' in query.lower():
                self.silver_queries.append(query)
                if rows is not None:
                    self.silver_rows.extend(rows)

        orig_executemany = conn.executemany
        orig_execute = conn.execute
        orig_fetchval = conn.fetchval
        orig_fetchrow = conn.fetchrow
        orig_fetch = conn.fetch

        async def executemany(query, rows, **kwargs):
            _record_if_silver(query, rows)
            return await orig_executemany(query, rows, **kwargs)

        async def execute(query, *args, **kwargs):
            _record_if_silver(query)
            return await orig_execute(query, *args, **kwargs)

        async def fetchval(query, *args, **kwargs):
            _record_if_silver(query)
            return await orig_fetchval(query, *args, **kwargs)

        async def fetchrow(query, *args, **kwargs):
            _record_if_silver(query)
            return await orig_fetchrow(query, *args, **kwargs)

        async def fetch(query, *args, **kwargs):
            _record_if_silver(query)
            return await orig_fetch(query, *args, **kwargs)

        conn.executemany = executemany
        conn.execute = execute
        conn.fetchval = fetchval
        conn.fetchrow = fetchrow
        conn.fetch = fetch


async def _run(mock_db_config, mock_spider, batch_size=None):
    pipeline = PersistencePipeline(mock_db_config)
    if batch_size is not None:
        pipeline.batch_size = batch_size
    pool = RecordingPool()
    pipeline.connection_pool = pool
    for item in _spider_yield_order():
        await pipeline.process_item(item, mock_spider)
    await pipeline.flush_all_batches()
    return pool


def _expected_tracks():
    return {(artist, title) for tracks in PLAYLISTS.values() for artist, title in tracks}


def _assert_bronze_only(pool):
    assert pool.silver_queries == [], f'unexpected silver_enriched_tracks SQL: {pool.silver_queries}'
    assert pool.silver_rows == [], f'unexpected silver_enriched_tracks rows: {pool.silver_rows}'

    bronze_rows = list(pool.conn.bronze_tracks.values())
    assert len(bronze_rows) == sum(len(t) for t in PLAYLISTS.values())
    playlist_ids = set(pool.conn.bronze_playlists.values())
    for row in bronze_rows:
        assert row['id'] is not None
        assert row['playlist_id'] in playlist_ids
        assert row['position'] is not None

    written_tracks = {(row['artist_name'], row['track_title']) for row in bronze_rows}
    assert written_tracks == _expected_tracks()


@pytest.mark.asyncio
async def test_mixesdb_tracks_write_bronze_with_ids_and_no_silver(mock_db_config, mock_spider):
    _assert_bronze_only(await _run(mock_db_config, mock_spider))


@pytest.mark.asyncio
async def test_bronze_flush_mid_run_never_writes_silver(mock_db_config, mock_spider):
    # Small batches force mid-run flushes while verifying zero INSERT INTO silver_enriched_tracks calls.
    _assert_bronze_only(await _run(mock_db_config, mock_spider, batch_size=3))
