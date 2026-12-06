"""
SN-T05: PersistencePipeline stops at bronze; ingest creates silver once.

Exercises the full MixesDB spider yield order (PlaylistItem, standalone
EnhancedTrackItem, EnhancedTrackArtistItem, positioned EnhancedSetlistTrackItem,
plus EnhancedTrackAdjacencyItem), including an "Unknown Artist" track and a bad
row triggering BRZ1 savepoint recovery. Verifies:
- bronze_scraped_playlists, bronze_scraped_tracks, and bronze_scraped_artists
  receive the expected rows with BRZ1 savepoints, BRZ2 JSON object raw_json,
  and BRZ3 non-null (source_url, source_playlist_id);
- ZERO SQL calls (execute, executemany, fetchval, fetchrow, fetch) touch any
  silver_* table (silver_enriched_tracks, silver_enriched_playlists,
  silver_playlist_tracks, silver_track_transitions, silver_enriched_artists)
  or song_adjacency, and no "Unknown Artist" silver write occurs.
"""
import copy
import json
import uuid

import pytest

from scrapers.items import (
    EnhancedSetlistItem,
    EnhancedSetlistTrackItem,
    EnhancedTrackAdjacencyItem,
    EnhancedTrackArtistItem,
    EnhancedTrackItem,
    PlaylistItem,
)
from scrapers.pipelines.persistence_pipeline import PersistencePipeline

SILVER_TABLES = (
    'silver_enriched_tracks',
    'silver_enriched_playlists',
    'silver_playlist_tracks',
    'silver_track_transitions',
    'silver_enriched_artists',
)


class _SpyTx:
    def __init__(self, conn):
        self.conn = conn

    async def __aenter__(self):
        self.conn.frames.append({'snapshot': self.conn.snapshot(), 'aborted': False})
        return self

    async def __aexit__(self, exc_type, exc, tb):
        frame = self.conn.frames.pop()
        outermost = not self.conn.frames
        if exc_type is not None or frame['aborted']:
            self.conn.restore(frame['snapshot'])
            if exc_type is None and not outermost:
                self.conn.frames[-1]['aborted'] = True
                raise RuntimeError('current transaction is aborted')
            return False
        return False


class _AsyncCtx:
    def __init__(self, value=None):
        self._value = value

    async def __aenter__(self):
        return self._value

    async def __aexit__(self, *exc):
        return False


class BronzeOnlySpyConn:
    """Fake asyncpg connection with Postgres savepoint semantics and full SQL call spy."""

    def __init__(self, failing_title=None):
        self.failing_title = failing_title
        self.frames = []
        self.sql_calls = []  # (method, query, args)
        self.track_savepoint_depths = []
        self.bronze_playlists = {}  # id -> row dict
        self.playlist_ids_by_name = {}  # playlist_name -> id
        self.bronze_tracks = {}  # (source, source_url, source_track_id) -> row dict
        self.bronze_artists = {}  # (source, source_artist_id) -> row dict

    def snapshot(self):
        return copy.deepcopy((
            self.bronze_playlists,
            self.playlist_ids_by_name,
            self.bronze_tracks,
            self.bronze_artists,
        ))

    def restore(self, snapshot):
        (
            self.bronze_playlists,
            self.playlist_ids_by_name,
            self.bronze_tracks,
            self.bronze_artists,
        ) = copy.deepcopy(snapshot)

    def transaction(self):
        return _SpyTx(self)

    def _check_tx(self):
        if self.frames and self.frames[-1]['aborted']:
            raise RuntimeError('current transaction is aborted, commands ignored until end of transaction block')

    def _fail(self, message):
        if self.frames:
            self.frames[-1]['aborted'] = True
        raise RuntimeError(message)

    async def fetchval(self, query, *args):
        self.sql_calls.append(('fetchval', query, args))
        self._check_tx()
        if 'INSERT INTO bronze_scraped_playlists' in query:
            source, source_url, source_playlist_id, scraper_version, raw_json, playlist_name, artist_name, event_name, event_date = args
            row_id = None
            for existing_id, existing in self.bronze_playlists.items():
                if (
                    existing['source'] == source
                    and existing['source_url'] == source_url
                    and existing['source_playlist_id'] == source_playlist_id
                    and source_playlist_id is not None
                ):
                    row_id = existing_id
                    break
            if row_id is None:
                row_id = str(uuid.uuid4())
            self.bronze_playlists[row_id] = {
                'id': row_id,
                'source': source,
                'source_url': source_url,
                'source_playlist_id': source_playlist_id,
                'scraper_version': scraper_version,
                'raw_json': raw_json,
                'playlist_name': playlist_name,
                'artist_name': artist_name,
                'event_name': event_name,
                'event_date': event_date,
            }
            self.playlist_ids_by_name[playlist_name] = row_id
            return row_id

        if 'INSERT INTO bronze_scraped_tracks' in query:
            self.track_savepoint_depths.append(len(self.frames))
            source, source_url, source_track_id, scraper_version, raw_json, artist_name, track_title, playlist_id, position = args
            if track_title == self.failing_title:
                self._fail('simulated track constraint failure')
            key = (source, source_url, source_track_id)
            row = self.bronze_tracks.get(key)
            if row is None:
                row = {'id': str(uuid.uuid4())}
                self.bronze_tracks[key] = row
            row.update(
                source=source,
                source_url=source_url,
                source_track_id=source_track_id,
                scraper_version=scraper_version,
                raw_json=raw_json,
                artist_name=artist_name,
                track_title=track_title,
                playlist_id=playlist_id,
                position=position,
            )
            return row['id']

        if 'FROM bronze_scraped_playlists' in query:
            return self.playlist_ids_by_name.get(args[0])

        return None

    async def execute(self, query, *args):
        self.sql_calls.append(('execute', query, args))
        self._check_tx()
        if 'UPDATE bronze_scraped_playlists' in query:
            playlist_id, marker = args
            row = self.bronze_playlists[playlist_id]
            raw = json.loads(row['raw_json'])
            if not isinstance(raw, dict):
                raw = {'raw': raw}
            raw.update(json.loads(marker))
            row['raw_json'] = json.dumps(raw)
        return 'UPDATE 1'

    async def executemany(self, query, records):
        self.sql_calls.append(('executemany', query, list(records)))
        self._check_tx()
        if 'INSERT INTO bronze_scraped_artists' in query:
            for source, source_url, source_artist_id, scraper_version, raw_json, artist_name in records:
                self.bronze_artists[(source, source_artist_id)] = {
                    'source': source,
                    'source_url': source_url,
                    'source_artist_id': source_artist_id,
                    'scraper_version': scraper_version,
                    'raw_json': raw_json,
                    'artist_name': artist_name,
                }

    async def fetchrow(self, query, *args):
        self.sql_calls.append(('fetchrow', query, args))
        self._check_tx()
        return None

    async def fetch(self, query, *args):
        self.sql_calls.append(('fetch', query, args))
        self._check_tx()
        return []


class BronzeOnlySpyPool:
    def __init__(self, conn):
        self.conn = conn

    def acquire(self):
        return _AsyncCtx(self.conn)


MIXES = [
    {
        'playlist': PlaylistItem(
            item_type='playlist',
            name='DJ One @ Club A 2024',
            source='mixesdb',
            source_url='https://www.mixesdb.com/w/Test_Mix_1',
            tracks=['Strobe', 'ID Track', 'Broken Track', 'Fingerprint'],
            total_tracks=4,
            tracklist_count=4,
            data_source='mixesdb',
            parsing_version='mixesdb_v1.1_xpath_fixed',
        ),
        'tracks': [
            ('Deadmau5', 'Strobe'),
            ('Unknown Artist', 'ID Track'),
            ('Bad Row Artist', 'Broken Track'),
            ('Lane 8', 'Fingerprint'),
        ],
    },
    {
        'playlist': EnhancedSetlistItem(
            setlist_name='DJ Two @ Festival B 2024',
            # BRZ3: external_urls only (no source_url or source_playlist_id)
            external_urls={'mixesdb': 'https://www.mixesdb.com/w/Test_Mix_2'},
            total_tracks=2,
            data_source='mixesdb',
        ),
        'tracks': [
            ('Eric Prydz', 'Opus'),
            ('Deadmau5', 'Strobe'),
        ],
    },
]


def _mixesdb_spider_items():
    for mix in MIXES:
        playlist = mix['playlist']
        playlist_name = playlist.get('name') or playlist['setlist_name']
        url = playlist.get('source_url') or playlist['external_urls']['mixesdb']
        yield playlist
        for position, (artist, title) in enumerate(mix['tracks'], start=1):
            yield EnhancedTrackItem(
                track_id=f'{artist}-{title}'.lower(),
                track_name=title,
                artist_name=artist,
                normalized_title=title.lower(),
                source_url=url,
                position_in_source=position,
                data_source='mixesdb',
            )
            yield EnhancedTrackArtistItem(
                track_name=title,
                artist_name=artist,
                artist_role='primary',
                position=0,
                data_source='mixesdb',
            )
            yield EnhancedSetlistTrackItem(
                setlist_name=playlist_name,
                track_name=title,
                artist_name=artist,
                track_order=position,
                source_url=url,
                data_source='mixesdb',
            )
        # Spider adjacency item must not trigger silver or song_adjacency SQL writes
        yield EnhancedTrackAdjacencyItem(
            track_1_name=mix['tracks'][0][1],
            track_2_name=mix['tracks'][1][1],
            distance=1,
            setlist_name=playlist_name,
            data_source='mixesdb',
        )


@pytest.mark.asyncio
async def test_mixesdb_yield_order_writes_bronze_only_with_savepoints_and_no_silver(mock_db_config, mock_spider):
    conn = BronzeOnlySpyConn(failing_title='Broken Track')
    pipeline = PersistencePipeline(mock_db_config)
    pipeline.connection_pool = BronzeOnlySpyPool(conn)

    for item in _mixesdb_spider_items():
        await pipeline.process_item(item, mock_spider)
    await pipeline.flush_all_batches()

    # 1. ZERO SQL calls touch any silver_* table or song_adjacency, and no Unknown Artist silver write occurs.
    for method, query, args in conn.sql_calls:
        lowered = query.lower()
        for table in SILVER_TABLES + ('song_adjacency',):
            assert table not in lowered, f'{method} touched forbidden table {table}: {query}'
        if 'silver_' in lowered:
            pytest.fail(f'Unexpected silver SQL via {method}: {query} ({args})')

    # 2. bronze_scraped_playlists: BRZ3 non-null identity, BRZ2 JSON object raw_json, BRZ1 incomplete flag.
    assert len(conn.bronze_playlists) == 2
    by_name = {row['playlist_name']: row for row in conn.bronze_playlists.values()}
    assert set(by_name) == {'DJ One @ Club A 2024', 'DJ Two @ Festival B 2024'}
    for name, expected_url in [
        ('DJ One @ Club A 2024', 'https://www.mixesdb.com/w/Test_Mix_1'),
        ('DJ Two @ Festival B 2024', 'https://www.mixesdb.com/w/Test_Mix_2'),
    ]:
        row = by_name[name]
        assert row['source_url'] == expected_url
        assert row['source_playlist_id'] == expected_url
        parsed_raw = json.loads(row['raw_json'])
        assert isinstance(parsed_raw, dict)
        assert (parsed_raw.get('name') or parsed_raw.get('setlist_name')) == name

    assert json.loads(by_name['DJ One @ Club A 2024']['raw_json'])['bronze_incomplete'] == {
        'reason': 'track_insert_failed',
        'failed_positions': [3],
    }
    assert 'bronze_incomplete' not in json.loads(by_name['DJ Two @ Festival B 2024']['raw_json'])

    # 3. bronze_scraped_tracks: 5 committed rows (position 3 rolled back in its BRZ1 savepoint),
    # including the "Unknown Artist" row at position 2, all with JSON object raw_json.
    assert len(conn.bronze_tracks) == 5
    assert conn.track_savepoint_depths and all(depth >= 2 for depth in conn.track_savepoint_depths)
    tracks_by_title = {(row['playlist_id'], row['position'], row['artist_name'], row['track_title'])
                       for row in conn.bronze_tracks.values()}
    mix1_id = by_name['DJ One @ Club A 2024']['id']
    mix2_id = by_name['DJ Two @ Festival B 2024']['id']
    assert tracks_by_title == {
        (mix1_id, 1, 'Deadmau5', 'Strobe'),
        (mix1_id, 2, 'Unknown Artist', 'ID Track'),
        (mix1_id, 4, 'Lane 8', 'Fingerprint'),
        (mix2_id, 1, 'Eric Prydz', 'Opus'),
        (mix2_id, 2, 'Deadmau5', 'Strobe'),
    }
    for row in conn.bronze_tracks.values():
        parsed_raw = json.loads(row['raw_json'])
        assert isinstance(parsed_raw, dict)
        assert parsed_raw.get('track_name') and parsed_raw.get('artist_name')

    # 4. bronze_scraped_artists & stats agreement.
    artist_names = {row['artist_name'] for row in conn.bronze_artists.values()}
    assert {'Deadmau5', 'Lane 8', 'Eric Prydz'}.issubset(artist_names)
    assert pipeline.stats['bronze_playlists_written'] == 2
    assert pipeline.stats['bronze_tracks_written'] == 5
    assert pipeline.stats['bronze_playlists_incomplete'] == 1
    assert pipeline.stats['records_written'] > pipeline.stats['bronze_tracks_written']


@pytest.mark.asyncio
async def test_silver_and_adjacency_batches_are_rejected(mock_db_config):
    conn = BronzeOnlySpyConn()
    pipeline = PersistencePipeline(mock_db_config)
    pipeline.connection_pool = BronzeOnlySpyPool(conn)

    for legacy_batch in ('tracks', 'playlists', 'playlist_tracks', 'song_adjacency'):
        assert legacy_batch not in pipeline.item_batches
        with pytest.raises((KeyError, ValueError)):
            await pipeline._flush_batch(legacy_batch)

    assert conn.sql_calls == []
