"""Feature check WQ00158 (JOBDATE, DS24B), written against the code as merged.

JOBDATE (plan/agents/JOBDATE_jobs_date_span.md): GET /api/v1/jobs takes created_from and created_to as
Australia/Melbourne calendar days (inclusive), 422s with a sentence, and sends X-Job-Retention-Days.
DS24B (plan/agents/DS24B_scrape_window_backend.md): GET/PUT /api/v1/scrape/window, and the hourly
scrape_targets scheduler queues nothing outside the window while manual scrapes are never limited.

Fakes stand in for asyncpg (no database is touched). services/ is read-only for this check.
Report: tests/feature-checks/FC-jobs-window.md.
"""
import asyncio
import os
import sys
import uuid
from datetime import date, datetime, timedelta, timezone
from zoneinfo import ZoneInfo

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
sys.path.insert(0, os.path.join(ROOT, 'services', 'rest_api'))
sys.path.insert(0, os.path.join(ROOT, 'services'))

import main  # noqa: E402,F401  (loads before routers.catalog_writes, which imports from it)
import routers.jobs as jobs_router  # noqa: E402
import routers.scrape_window as window_router  # noqa: E402
from common.datalayer import target_scrape  # noqa: E402

MELBOURNE = ZoneInfo('Australia/Melbourne')
NOW = datetime(2026, 10, 30, 1, 0, tzinfo=timezone.utc)


class UndefinedTableError(Exception):
    """Same class name asyncpg raises for a missing table."""


def job_row(created_at, kind='scrape'):
    return {'id': uuid.uuid4(), 'kind': kind, 'idempotency_key': f'k-{created_at.isoformat()}', 'status': 'succeeded',
            'attempts': 1, 'max_attempts': 3, 'run_after': created_at, 'started_at': created_at,
            'finished_at': created_at, 'last_error': None, 'payload': '{"source": "mixesdb"}', 'result': None,
            'created_at': created_at, 'updated_at': created_at}


class JobsConn:
    """Records every query. fetch() applies the span the router sends the way Postgres would
    (naive Melbourne midnights read AT TIME ZONE 'Australia/Melbourne'), using zoneinfo."""

    def __init__(self, rows):
        self.rows, self.calls, self.enqueued = rows, [], []

    async def fetch(self, query, *params):
        self.calls.append((query, params))
        if 'created_at >=' not in query:
            return self.rows
        start, end = params[2], params[3]
        lo = start.replace(tzinfo=MELBOURNE) if start else None
        hi = end.replace(tzinfo=MELBOURNE) if end else None
        return [r for r in self.rows if (lo is None or r['created_at'] >= lo) and (hi is None or r['created_at'] < hi)]

    async def fetchrow(self, query, *params):
        self.calls.append((query, params))
        if 'scrape_window' in query:
            raise AssertionError('a manual scrape must never read the scrape window')
        if 'INSERT INTO ingestion_jobs' in query:
            self.enqueued.append(params)
            row = job_row(NOW)
            row['status'] = 'queued'
            return row
        return None


class Pool:
    def __init__(self, conn):
        self.conn = conn

    def acquire(self):
        conn = self.conn

        class Ctx:
            async def __aenter__(self):
                return conn

            async def __aexit__(self, *exc):
                return False
        return Ctx()


def utc(y, m, d, h, mi=0):
    return datetime(y, m, d, h, mi, tzinfo=timezone.utc)


# Around the 4 Oct 2026 DST start (AEST +10 to AEDT +11 at 02:00 local).
ROWS = [
    job_row(utc(2026, 10, 2, 13, 59)),   # 2 Oct 23:59 AEST
    job_row(utc(2026, 10, 2, 14, 0)),    # 3 Oct 00:00 AEST  (first instant of 3 Oct)
    job_row(utc(2026, 10, 3, 13, 59)),   # 3 Oct 23:59 AEST
    job_row(utc(2026, 10, 3, 14, 0)),    # 4 Oct 00:00 AEST  (first instant of 4 Oct)
    job_row(utc(2026, 10, 4, 12, 59)),   # 4 Oct 23:59 AEDT  (4 Oct has 23 hours)
    job_row(utc(2026, 10, 4, 13, 0)),    # 5 Oct 00:00 AEDT
]


@pytest.fixture
def jobs_api(monkeypatch):
    conn = JobsConn(ROWS)
    monkeypatch.setattr(jobs_router, 'get_pool', lambda: Pool(conn))
    app = FastAPI()
    app.include_router(jobs_router.router)
    return conn, TestClient(app)


def listed(response):
    assert response.status_code == 200, response.text
    return sorted(datetime.fromisoformat(r['created_at'].replace('Z', '+00:00')) for r in response.json())


# ---- JOBDATE ----

def test_jobdate_no_span_keeps_the_existing_list_query(jobs_api):
    conn, client = jobs_api
    response = client.get('/api/v1/jobs', params={'kind': 'scrape', 'status': 'succeeded', 'limit': 5, 'offset': 1})
    assert response.status_code == 200
    query, params = conn.calls[-1]
    assert 'created_at >=' not in query
    assert params == ('succeeded', 'scrape', 5, 1)


def test_jobdate_span_is_melbourne_days_inclusive_across_dst(jobs_api):
    conn, client = jobs_api
    got = listed(client.get('/api/v1/jobs', params={'created_from': '2026-10-03', 'created_to': '2026-10-04'}))
    # Method 1: the expected instants written out by hand with fixed offsets (+10 before 02:00 on 4 Oct, +11 after).
    by_hand = [utc(2026, 10, 2, 14, 0), utc(2026, 10, 3, 13, 59), utc(2026, 10, 3, 14, 0), utc(2026, 10, 4, 12, 59)]
    # Method 2: zoneinfo's own Melbourne day for each row.
    by_zone = sorted(r['created_at'] for r in ROWS
                     if date(2026, 10, 3) <= r['created_at'].astimezone(MELBOURNE).date() <= date(2026, 10, 4))
    assert by_hand == by_zone, 'the two methods disagree on the expected rows'
    assert got == by_hand
    query, params = conn.calls[-1]
    assert "AT TIME ZONE 'Australia/Melbourne'" in query
    assert params[2] == datetime(2026, 10, 3) and params[3] == datetime(2026, 10, 5)


def test_jobdate_open_ended_spans(jobs_api):
    _, client = jobs_api
    assert listed(client.get('/api/v1/jobs', params={'created_from': '2026-10-04'})) == [utc(2026, 10, 3, 14, 0), utc(2026, 10, 4, 12, 59), utc(2026, 10, 4, 13, 0)]
    assert listed(client.get('/api/v1/jobs', params={'created_to': '2026-10-02'})) == [utc(2026, 10, 2, 13, 59)]


@pytest.mark.parametrize('params, sentence', [
    ({'created_from': '2026-13-01'}, 'created_from must be a date as YYYY-MM-DD'),
    ({'created_to': '30/10/2026'}, 'created_to must be a date as YYYY-MM-DD'),
    ({'created_from': '2026-10-31', 'created_to': '2026-10-30'}, 'created_from must not be after created_to'),
])
def test_jobdate_bad_dates_are_422_with_a_sentence(jobs_api, params, sentence):
    _, client = jobs_api
    response = client.get('/api/v1/jobs', params=params)
    assert response.status_code == 422
    assert response.json()['detail'] == sentence


@pytest.mark.xfail(strict=True, reason='JOBDATE-HDR: routers/jobs.py list_jobs sends no X-Job-Retention-Days header '
                                       '(brief step 2); see tests/feature-checks/FC-jobs-window.md')
def test_jobdate_sends_the_retention_header(jobs_api, monkeypatch):
    _, client = jobs_api
    monkeypatch.delenv('JOB_RETENTION_DAYS', raising=False)
    response = client.get('/api/v1/jobs', params={'kind': 'scrape', 'created_from': '2026-10-30', 'created_to': '2026-10-31'})
    assert response.headers.get('X-Job-Retention-Days') == '14'


# ---- DS24B: the window endpoint ----

class WindowConn:
    def __init__(self, row=None, missing=False):
        self.row, self.missing, self.writes = row, missing, []

    async def fetchrow(self, query, *params):
        if self.missing:
            raise UndefinedTableError('relation "scrape_window" does not exist')
        if 'INSERT' in query or 'UPDATE' in query:
            self.writes.append(params)
            self.row = {'starts_on': params[0], 'ends_on': params[1], 'updated_at': NOW}
        return self.row

    async def fetchval(self, query, *params):
        return None

    async def execute(self, query, *params):
        return 'OK'

    def transaction(self):
        class Tx:
            async def __aenter__(self):
                return self

            async def __aexit__(self, *exc):
                return False
        return Tx()


def window_client(monkeypatch, conn):
    monkeypatch.setattr(window_router, 'get_pool', lambda: Pool(conn))
    app = FastAPI()
    window_router.register(app)
    return TestClient(app)


def test_ds24b_window_reads_open_when_never_set(monkeypatch):
    client = window_client(monkeypatch, WindowConn(row=None))
    body = client.get('/api/v1/scrape/window').json()
    assert body['starts_on'] is None and body['ends_on'] is None


def test_ds24b_put_stores_and_returns_the_window(monkeypatch):
    conn = WindowConn()
    client = window_client(monkeypatch, conn)
    response = client.put('/api/v1/scrape/window', json={'starts_on': '2026-12-01', 'ends_on': '2026-12-31'})
    assert response.status_code == 200, response.text
    assert response.json()['starts_on'] == '2026-12-01' and response.json()['ends_on'] == '2026-12-31'
    assert [str(v) for v in conn.writes[-1][:2]] == ['2026-12-01', '2026-12-31']
    assert client.get('/api/v1/scrape/window').json()['ends_on'] == '2026-12-31'


@pytest.mark.parametrize('body', [
    {'starts_on': '2026-12-31', 'ends_on': '2026-12-01'},
    {'starts_on': '2026-02-30', 'ends_on': None},
    {'starts_on': '1 Dec 2026', 'ends_on': None},
])
def test_ds24b_put_rejects_bad_or_reversed_dates_with_422(monkeypatch, body):
    conn = WindowConn()
    client = window_client(monkeypatch, conn)
    response = client.put('/api/v1/scrape/window', json=body)
    assert response.status_code == 422
    assert conn.writes == []
    detail = response.json()['detail']
    message = detail if isinstance(detail, str) else detail[0]['msg']
    assert len(message.split()) >= 3, f'422 should carry a sentence, got {message!r}'


# ---- DS24B: the scheduler honours the window, manual scrapes do not ----

class SchedulerConn:
    def __init__(self, window):
        self.window, self.target_queries, self.enqueued = window, 0, []

    async def fetchrow(self, query, *params):
        if 'scrape_window' in query:
            if self.window == 'missing':
                raise UndefinedTableError('relation "scrape_window" does not exist')
            return self.window
        if 'INSERT INTO ingestion_jobs' in query:
            self.enqueued.append(params)
            return {'id': uuid.uuid4()}
        return None

    async def fetch(self, query, *params):
        self.target_queries += 1
        return [{'track_id': uuid.uuid4(), 'artist': 'Fixture Artist', 'title': 'Fixture Title'}]


def run_scheduler(monkeypatch, window, today):
    async def fixed_today(conn, now=None):
        return today
    monkeypatch.setattr(target_scrape, 'today_in_melbourne', fixed_today)
    monkeypatch.setenv('SCRAPE_TARGETS_ENABLED', 'true')
    monkeypatch.setenv('SCRAPE_TARGET_SOURCES', 'mixesdb,1001tracklists')
    conn = SchedulerConn(window)
    return conn, asyncio.run(target_scrape.scrape_targets(conn))


DEC = {'starts_on': date(2026, 12, 1), 'ends_on': date(2026, 12, 31), 'updated_at': NOW}


@pytest.mark.parametrize('today', [date(2026, 11, 30), date(2027, 1, 1)])
def test_ds24b_outside_the_window_nothing_is_selected_or_queued(monkeypatch, today):
    conn, result = run_scheduler(monkeypatch, DEC, today)
    assert result == {'selected': 0, 'enqueued': 0, 'skipped_existing': 0, 'outside_window': True,
                      'starts_on': '2026-12-01', 'ends_on': '2026-12-31'}
    assert conn.target_queries == 0, 'last_searched must be left alone: the target query never runs'
    assert conn.enqueued == []


@pytest.mark.parametrize('window, today', [
    (DEC, date(2026, 12, 1)),
    (DEC, date(2026, 12, 31)),
    ({'starts_on': date(2026, 12, 1), 'ends_on': None, 'updated_at': NOW}, date(2027, 6, 1)),
    ({'starts_on': None, 'ends_on': date(2026, 12, 31), 'updated_at': NOW}, date(2026, 1, 1)),
    (None, date(2026, 12, 5)),
    ('missing', date(2026, 12, 5)),
])
def test_ds24b_inside_or_without_a_window_targets_are_queued(monkeypatch, window, today):
    conn, result = run_scheduler(monkeypatch, window, today)
    assert 'outside_window' not in result
    assert result['selected'] == 1 and result['enqueued'] == 2   # one job per source
    assert len(conn.enqueued) == 2


def test_ds24b_today_is_the_melbourne_date_not_utc():
    instant = datetime(2026, 10, 3, 15, 30, tzinfo=timezone.utc)
    by_zone = target_scrape.melbourne_date(instant)
    by_hand = (instant + timedelta(hours=10)).date()   # AEST +10 still applies at 01:30 local on 4 Oct
    assert by_zone == by_hand == date(2026, 10, 4)
    assert instant.date() == date(2026, 10, 3)


def test_ds24b_manual_scrapes_are_never_limited(monkeypatch):
    conn = JobsConn([])
    monkeypatch.setattr(jobs_router, 'get_pool', lambda: Pool(conn))
    app = FastAPI()
    app.include_router(jobs_router.router)
    response = TestClient(app).post('/api/v1/scrape/trigger', params={'source': 'mixesdb', 'search_query': 'Deadmau5 Strobe'})
    assert response.status_code == 202, response.text
    assert response.json()['created'] is True
    assert len(conn.enqueued) == 1   # JobsConn.fetchrow fails the test if the trigger reads scrape_window
