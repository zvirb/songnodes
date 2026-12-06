"""Feature check WQ00159 (BRZ1, SC2B), written against the code as merged.

BRZ1 (plan/agents/BRZ1_bronze_batch_savepoints.md): each bronze row insert runs in its own savepoint, so a
bad row is rolled back alone, skipped and counted, and the rest of the batch commits.
SC2B (plan/agents/SC2B_playlists_found.md): after a target's scrape job, target_tracks.playlists_found is a
recount (never an increment), written in a savepoint, called by the scrape handler only for a target id.

Fakes stand in for asyncpg and the unified scraper (no database or network). scrapers/ and services/ are
read-only for this check. The Postgres-like transaction fake is the BRZ1 test's own
(scrapers/tests/test_bronze_batch_bad_row.py), so both checks model the same abort semantics.
Report: tests/feature-checks/FC-bronze-integrity.md.
"""
import asyncio
import os
import sys
from datetime import datetime, timedelta, timezone
from unittest.mock import AsyncMock, MagicMock, patch
from uuid import uuid4

import httpx
import pytest

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
sys.path.insert(0, ROOT)
sys.path.insert(0, os.path.join(ROOT, 'services'))

from scrapers.tests.test_bronze_batch_bad_row import PostgresLikeConn, _run  # noqa: E402
from common.datalayer import handlers, target_scrape  # noqa: E402


@pytest.fixture
def mock_db_config():
    return {'host': 'localhost', 'port': 5432, 'database': 'fixture_db', 'user': 'fixture', 'password': 'fixture'}


@pytest.fixture
def mock_spider():
    spider = MagicMock()
    spider.name = 'fixture_spider'
    spider.settings = {}
    return spider


# ---- BRZ1 ----

def counts_agree(pipeline, conn, result):
    """Method 1: rows actually in the fake tables. Method 2: what the pipeline and the scraper API report."""
    in_table = len(conn.bronze_tracks)
    assert pipeline.stats['bronze_tracks_written'] == in_table
    assert result['bronze_tracks_persisted'] == in_table
    assert result['bronze_tracks_queued'] - result['bronze_tracks_persisted'] == result.get('data_loss_count', 0)
    return in_table


@pytest.mark.asyncio
async def test_brz1_no_bad_row_writes_all_ten_and_flags_nothing(monkeypatch, caplog, mock_db_config, mock_spider):
    conn = PostgresLikeConn()
    pipeline, result, _ = await _run(monkeypatch, caplog, mock_db_config, mock_spider, conn)
    assert counts_agree(pipeline, conn, result) == 10
    assert result['data_loss_detected'] is False
    assert all('bronze_incomplete' not in (raw if isinstance(raw, dict) else {}) for raw in conn.playlist_raw.values())


@pytest.mark.asyncio
async def test_brz1_a_bad_first_row_does_not_abort_the_rest_of_the_batch(monkeypatch, caplog, mock_db_config, mock_spider):
    # 'Strobe' is row 1 of playlist one and row 2 of playlist two: the very first insert of the batch fails.
    conn = PostgresLikeConn(failing_title='Strobe')
    pipeline, result, log = await _run(monkeypatch, caplog, mock_db_config, mock_spider, conn)
    assert counts_agree(pipeline, conn, result) == 8
    assert result['data_loss_count'] == 2
    assert all(row['track_title'] != 'Strobe' for row in conn.bronze_tracks.values())
    assert '✓ Inserted 8 tracks to bronze layer (skipped=0, errors=2)' in log
    one = conn.bronze_playlists['Artist One @ Club A 2024']
    two = conn.bronze_playlists['Artist Two @ Festival B 2024']
    assert conn.playlist_raw[one]['bronze_incomplete']['failed_positions'] == [1]
    assert conn.playlist_raw[two]['bronze_incomplete']['failed_positions'] == [2]
    assert pipeline.stats['bronze_playlists_incomplete'] == 2


@pytest.mark.asyncio
async def test_brz1_a_bad_last_row_keeps_the_nine_before_it(monkeypatch, caplog, mock_db_config, mock_spider):
    conn = PostgresLikeConn(failing_title='Children')   # last row of the batch (playlist two, position 5)
    pipeline, result, log = await _run(monkeypatch, caplog, mock_db_config, mock_spider, conn)
    assert counts_agree(pipeline, conn, result) == 9
    assert result['data_loss_count'] == 1
    assert 'Error inserting bronze track' in log and 'Children' in log


# ---- SC2B ----

class RecountConn:
    """Models the record_playlists_found UPDATE over an ingestion_jobs list, the way the SQL reads it."""

    def __init__(self, target_id, last_searched, jobs, exists=True):
        self.target_id, self.last_searched, self.jobs, self.exists = target_id, last_searched, jobs, exists
        self.playlists_found, self.savepoints, self.queries = None, 0, []

    def transaction(self):
        conn = self

        class Tx:
            async def __aenter__(self):
                conn.savepoints += 1
                return self

            async def __aexit__(self, *exc):
                return False
        return Tx()

    async def fetchrow(self, query, *params):
        self.queries.append(query)
        return {'last_searched': self.last_searched} if self.exists else None

    async def fetchval(self, query, *params):
        self.queries.append(query)
        _, own_playlists, own_job = params
        total = own_playlists + sum(j['bronze_playlists'] for j in self.jobs
                                    if j['status'] == 'succeeded' and j['created_at'] >= self.last_searched
                                    and j['id'] != own_job)
        self.playlists_found = total
        return total


T0 = datetime(2026, 12, 1, 0, 0, tzinfo=timezone.utc)


def test_sc2b_no_target_id_means_no_database_call():
    conn = RecountConn(uuid4(), T0, [])
    for payload in ({'search_query': 'Fixture Artist - Fixture Title'}, {'target_track_id': 'not-a-uuid'}):
        assert asyncio.run(target_scrape.record_playlists_found(conn, payload, 3)) is None
    assert conn.queries == []


def test_sc2b_recount_is_this_search_only_and_a_retry_gives_the_same_number():
    target, own = uuid4(), uuid4()
    other = {'id': uuid4(), 'status': 'succeeded', 'bronze_playlists': 3, 'created_at': T0 + timedelta(minutes=5)}
    older = {'id': uuid4(), 'status': 'succeeded', 'bronze_playlists': 9, 'created_at': T0 - timedelta(days=7)}
    dead = {'id': uuid4(), 'status': 'dead', 'bronze_playlists': 5, 'created_at': T0 + timedelta(minutes=6)}
    conn = RecountConn(target, T0, [other, older, dead])
    payload = {'target_track_id': str(target), 'job_id': str(own)}
    first = asyncio.run(target_scrape.record_playlists_found(conn, payload, 4))
    retry = asyncio.run(target_scrape.record_playlists_found(conn, payload, 4))
    by_hand = 4 + 3   # this job plus the other source of the same search; the old search and the dead job do not count
    assert first == retry == by_hand
    sql = conn.queries[-1]
    assert 'SET playlists_found = $2 +' in sql and 'playlists_found + ' not in sql, 'a recount, never an increment'
    assert conn.savepoints == 2, 'each call runs in its own nested transaction (savepoint)'


def test_sc2b_missing_target_is_skipped():
    conn = RecountConn(uuid4(), T0, [], exists=False)
    assert asyncio.run(target_scrape.record_playlists_found(conn, {'target_track_id': str(uuid4())}, 2)) is None
    assert conn.playlists_found is None and len(conn.queries) == 1, 'only the lock query runs; no UPDATE'


def scraper_ctx(playlists=2, tracks=10):
    def reply(request):
        return httpx.Response(200, json={'bronze_playlists_persisted': playlists, 'bronze_tracks_persisted': tracks})
    return handlers.Context(http=httpx.AsyncClient(transport=httpx.MockTransport(reply)), scraper_url='http://scraper.fixture')


def test_sc2b_scrape_handler_records_the_count_with_the_jobs_own_playlists():
    payload = {'source': 'mixesdb', 'search_query': 'Fixture Artist - Fixture Title', 'target_track_id': str(uuid4())}
    with patch('common.datalayer.target_scrape.record_playlists_found', new_callable=AsyncMock) as record:
        result = asyncio.run(handlers.scrape(MagicMock(), scraper_ctx(playlists=2), payload))
    record.assert_awaited_once()
    assert record.await_args.args[1] == payload and record.await_args.args[2] == 2
    assert result['bronze_playlists'] == 2


@pytest.mark.xfail(strict=True, reason='SC2B-FAILSOFT: handlers.scrape awaits record_playlists_found with no try/except, '
                                       'so a failed count fails the scrape job (brief step 2); see tests/feature-checks/FC-bronze-integrity.md')
def test_sc2b_a_failed_count_never_fails_the_scrape_job():
    payload = {'source': 'mixesdb', 'search_query': 'Fixture Artist - Fixture Title', 'target_track_id': str(uuid4())}
    with patch('common.datalayer.target_scrape.record_playlists_found', new_callable=AsyncMock, side_effect=RuntimeError('fixture: lock timeout')):
        result = asyncio.run(handlers.scrape(MagicMock(), scraper_ctx(), payload))
    assert result['bronze_playlists'] == 2


@pytest.mark.xfail(strict=True, reason='SC2B-RESULT: the scrape job result has no target_playlists_found field, so a missing or archived '
                                       'target is not said in the result (brief step 2); see tests/feature-checks/FC-bronze-integrity.md')
def test_sc2b_a_missing_target_is_said_in_the_job_result():
    payload = {'source': 'mixesdb', 'search_query': 'Fixture Artist - Fixture Title', 'target_track_id': str(uuid4())}
    with patch('common.datalayer.target_scrape.record_playlists_found', new_callable=AsyncMock, return_value=None):
        result = asyncio.run(handlers.scrape(MagicMock(), scraper_ctx(), payload))
    assert 'target_playlists_found' in result and result['target_playlists_found'] is None


@pytest.mark.xfail(strict=True, reason='SC2B-MATCH: the count sums bronze_playlists of the search\'s jobs; the brief counts distinct bronze '
                                       'playlists holding a track matching the target (STATUS.md SC2B slot lists this as a follow-up); '
                                       'see tests/feature-checks/FC-bronze-integrity.md')
def test_sc2b_count_is_distinct_bronze_playlists_holding_the_target_track():
    conn = RecountConn(uuid4(), T0, [])
    asyncio.run(target_scrape.record_playlists_found(conn, {'target_track_id': str(conn.target_id)}, 1))
    assert 'bronze_scraped_tracks' in conn.queries[-1]
