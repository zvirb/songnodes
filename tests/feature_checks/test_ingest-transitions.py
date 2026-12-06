"""Feature check WQ00160 (SN-T03, SN-T04, SN-T08), written against the code as merged.

SN-T03 (c25afaa1, PR #592): the library ingest keeps energy, rotation, pillar and ISRC, documents them in
contracts/library_ingest.openapi.yaml, and answers 409 when an Idempotency-Key is reused with a different body.
SN-T04 (661478c4, PR #590): the frontend nginx /api/ body limit covers the 50 MB library import, so a 5 MB
import is accepted; the dialog maps 413 to a clear message.
SN-T08 (83bf02ab): GET /api/v1/transitions/export publishes the transitions feed (contracts/transitions.v1.json),
which sister projects match against their library by ISRC.

No database, network or running service: functions are run against in-test fakes of the asyncpg connection
and pool; router functions are loaded from source with ast (FastAPI is not needed). services/, scrapers/ and
frontend/ are read-only. Parts that need the live stack are skipped with the reason.
Report: tests/feature-checks/FC-ingest-transitions.md.
"""
import ast
import asyncio
import json
import os
import re
import sys
import uuid
from datetime import datetime, timezone

import pytest

sys.dont_write_bytecode = True


def _repo_root():
    env = os.environ.get('SONGNODES_ROOT')
    if env:
        return os.path.abspath(env)
    here = os.path.dirname(os.path.abspath(__file__))
    while here != os.path.dirname(here):
        if os.path.isfile(os.path.join(here, 'AGENTS.md')) and os.path.isdir(os.path.join(here, 'services')):
            return here
        here = os.path.dirname(here)
    raise RuntimeError('repo root (folder with AGENTS.md and services/) not found; set SONGNODES_ROOT')


ROOT = _repo_root()
SERVICES = os.path.join(ROOT, 'services')
if SERVICES not in sys.path:
    sys.path.insert(0, SERVICES)

from common.datalayer import jobs as jobs_domain  # noqa: E402
from common.datalayer.errors import CatalogError  # noqa: E402
from common.datalayer.ingest import raw_evidence  # noqa: E402
import library.importer.import_library as importer  # noqa: E402

INGEST_ROUTER = os.path.join(SERVICES, 'rest_api', 'routers', 'library_ingest.py')
TRANSITIONS_ROUTER = os.path.join(SERVICES, 'rest_api', 'routers', 'transitions_export.py')
INGEST_CONTRACT = os.path.join(ROOT, 'contracts', 'library_ingest.openapi.yaml')
TRANSITIONS_CONTRACT = os.path.join(ROOT, 'contracts', 'transitions.v1.json')
FRONTEND_DOCKERFILE = os.path.join(ROOT, 'frontend', 'Dockerfile')
IMPORT_DIALOG = os.path.join(ROOT, 'frontend', 'src', 'features', 'musicLibrary', 'components', 'LibraryImportDialog.tsx')
MB = 1024 * 1024
LIVE = 'needs the live stack (Postgres, worker, rest-api, frontend nginx); the e2e rebuild task runs it live'


def _read(path):
    with open(path, encoding='utf-8') as f:
        return f.read()


def _function_node(path, name):
    tree = ast.parse(_read(path), filename=path)
    for node in tree.body:
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)) and node.name == name:
            return node
    raise AssertionError(f'{name} not found in {path}')


def _load_function(path, name, namespace):
    """Compile one top-level function from source, without its decorators, into `namespace` (real line numbers)."""
    node = _function_node(path, name)
    node.decorator_list = []
    code = compile(ast.Module(body=[node], type_ignores=[]), path, 'exec')
    exec(code, namespace)
    return namespace[name]


def _param_default(*args, **kwargs):
    """Stand-in for fastapi Header/Body/Query: the declared default."""
    return args[0] if args else kwargs.get('default')


def _decorators(path, name):
    return [ast.unparse(d) for d in _function_node(path, name).decorator_list]


# ---- in-test fakes (asyncpg-like) ----

class _Acquire:
    def __init__(self, conn):
        self.conn = conn

    async def __aenter__(self):
        return self.conn

    async def __aexit__(self, *exc):
        return False


class FakePool:
    def __init__(self, conn):
        self.conn = conn

    def acquire(self):
        return _Acquire(self.conn)


class JobsConn:
    """ingestion_jobs as asyncpg sees it: payload goes in as json text and comes back as text (jsonb, no codec)."""

    def __init__(self):
        self.jobs = {}

    async def fetchrow(self, query, *args):
        q = ' '.join(query.split())
        if q.startswith('INSERT INTO ingestion_jobs'):
            kind, key, payload_text, max_attempts = args
            if (kind, key) in self.jobs:
                return None
            row = {'id': uuid.uuid4(), 'kind': kind, 'status': 'queued', 'payload': payload_text,
                   'max_attempts': max_attempts}
            self.jobs[(kind, key)] = row
            return row
        if 'FROM ingestion_jobs WHERE kind = $1 AND idempotency_key = $2' in q:
            return self.jobs.get((args[0], args[1]))
        raise AssertionError(f'unexpected query: {q[:80]}')


class LibraryConn:
    """Records the library schema writes the importer makes; every conditional insert reports a new row."""

    def __init__(self):
        self.executed = []
        self.inserted = []

    def transaction(self):
        return _Acquire(self)

    async def execute(self, query, *args):
        self.executed.append((' '.join(query.split()), args))

    async def fetchval(self, query, *args):
        self.inserted.append((' '.join(query.split()), args))
        return 1

    async def fetch(self, query, *args):
        return []

    async def fetchrow(self, query, *args):
        return None


def _ingest_namespace(pool):
    import common.datalayer.jobs  # noqa: F401
    return {'json': json, 'CatalogError': CatalogError, 'domain': jobs_domain, 'get_pool': lambda: pool,
            'Header': _param_default, 'Body': _param_default, 'Dict': dict, 'Any': object, 'Optional': None}


def _ingest(conn):
    return _load_function(INGEST_ROUTER, 'ingest_library', _ingest_namespace(FakePool(conn)))


def _run_import(monkeypatch, payload):
    """Run the library_ingest job's importer with fakes below process_payload's own logic."""
    seen = {'evidence': [], 'energy': [], 'outbox': []}
    ids = {}

    async def upsert_track(conn, artist, title, bronze_id, source, raw=None, by='ingest'):
        tid = ids.setdefault((artist, title), uuid.uuid4())
        for field, value in raw_evidence(raw or {}).items():  # what the real upsert_track records from raw
            seen['evidence'].append((tid, field, value, 'upsert_track'))
        return {'id': tid, 'status': 'created'}

    async def record(conn, track_id, field, value, source, method='provider', **kw):
        seen['evidence'].append((track_id, field, value, source))

    async def apply_all(conn, track_id):
        return {}

    async def apply_energy(conn, track_id, readings):
        seen['energy'].append((track_id, list(readings)))
        return {}

    async def append(conn, *args, **kwargs):
        seen['outbox'].append(args)

    monkeypatch.setattr(importer, 'upsert_track', upsert_track)
    monkeypatch.setattr(importer, 'record_evidence', record)
    monkeypatch.setattr(importer, 'apply_evidence', apply_all)
    monkeypatch.setattr(importer, 'apply_energy', apply_energy)
    monkeypatch.setattr(importer, 'append_outbox', append)
    conn = LibraryConn()
    stats = asyncio.run(importer.process_payload(conn, payload))
    return conn, stats, seen


def _rotation_rows(conn):
    return [args for q, args in conn.inserted if q.startswith('INSERT INTO library.rotation_history')]


def _evidence(seen, field):
    return [value for _, f, value, _ in seen['evidence'] if f == field]


EXPORT_TRACK = {  # the Library page's library.json short keys (test data)
    'id': 'h:fixture00001', 'a': 'Fixture Artist', 't': 'Fixture Title', 'm': 'Extended Mix', 'g': 'Tech House',
    'p': 'House', 'bpm': 126, 'k': '8A', 'e': 7, 'rot': 3, 'd': 371.2, 'lbl': 'Fixture Label',
    'tidal': 'https://tidal.com/browse/track/503838165', 'dz': 'https://www.deezer.com/track/2378543155',
    'isrc': 'GBFIX2600001', 'src': ['fixture_radio'], 'first': '2026-10-01', 'last': '2026-10-24', 'tags': ['peak'],
}
EXPORT_PAYLOAD = {'generated': '2026-11-01T09:00:00+11:00', 'sources': [], 'runs': [], 'tracks': [EXPORT_TRACK]}
FULL_PAYLOAD = {  # the long-key ingest shape documented in contracts/library_ingest.openapi.yaml (test data)
    'tracks': [{'id': 'h:fixture00002', 'artist': 'Fixture Artist', 'title': 'Second Title', 'pillar': 'Techno',
                'energy': 6, 'rotation': 2, 'isrc': 'GBFIX2600002', 'bpm': 132, 'key': '5A'}],
}


# ---- SN-T03: the ingest keeps energy, rotation, pillar and ISRC ----

def test_snt03_contract_documents_energy_rotation_pillar_and_isrc():
    import yaml
    spec = yaml.safe_load(_read(INGEST_CONTRACT))
    post = spec['paths']['/api/v1/library/ingest']['post']
    props = post['requestBody']['content']['application/json']['schema']['properties']['tracks']['items']['properties']
    assert props['energy']['type'] == 'number' and props['e']['type'] == 'number'
    assert props['rotation']['type'] == 'integer' and props['rot']['type'] == 'integer'
    assert props['pillar']['type'] == 'string' and props['p']['type'] == 'string'
    assert props['isrc']['type'] == 'string'
    header = [p for p in post['parameters'] if p['in'] == 'header']
    assert header == [{'in': 'header', 'name': 'Idempotency-Key', 'schema': {'type': 'string'}, 'required': True}]
    assert set(post['responses']) >= {'202', '409'}


def test_snt03_export_payload_keeps_energy_rotation_and_pillar(monkeypatch):
    conn, stats, seen = _run_import(monkeypatch, EXPORT_PAYLOAD)
    assert stats['tracks']['inserted'] == 1
    (_, readings), = seen['energy']
    assert [(float(r.raw_value), r.raw_scale, r.source) for r in readings] == [(7.0, '1-10', 'provider')]
    rot, = _rotation_rows(conn)
    assert rot[1] == '3' and rot[2] is not None  # rotation 3 as of the export's generated time
    assert stats['rotation_history']['inserted'] == 1
    assert 'House' in _evidence(seen, 'genre')  # the pillar is the Library page's genre and wins over g


@pytest.mark.xfail(strict=True, raises=AssertionError,
                   reason='SNT03-ISRC: _from_export does not copy isrc, so an export track ISRC is never recorded')
def test_snt03_export_payload_keeps_isrc(monkeypatch):
    _, _, seen = _run_import(monkeypatch, EXPORT_PAYLOAD)
    assert _evidence(seen, 'isrc'), 'no isrc evidence recorded for an export track carrying isrc'


def test_snt03_full_payload_keeps_energy_and_isrc(monkeypatch):
    _, stats, seen = _run_import(monkeypatch, FULL_PAYLOAD)
    assert stats['tracks']['inserted'] == 1
    assert 'GBFIX2600002' in _evidence(seen, 'isrc')
    (_, readings), = seen['energy']
    assert float(readings[0].raw_value) == 6.0


@pytest.mark.xfail(strict=True, raises=AssertionError,
                   reason='SNT03-LONGKEYS: the long-key track fields pillar and rotation are ignored by _process_payload')
def test_snt03_full_payload_keeps_pillar_and_rotation(monkeypatch):
    conn, _, seen = _run_import(monkeypatch, FULL_PAYLOAD)
    assert 'Techno' in _evidence(seen, 'genre') + _evidence(seen, 'pillar'), 'pillar not kept'
    assert [r[1] for r in _rotation_rows(conn)] == ['2'], 'rotation not kept'


# ---- SN-T03: idempotency ----

def test_snt03_route_is_post_202_and_maps_domain_errors():
    decorators = _decorators(INGEST_ROUTER, 'ingest_library')
    assert decorators[0] == "router.post('/api/v1/library/ingest', status_code=202)"
    assert 'domain_errors' in decorators
    src = _read(os.path.join(SERVICES, 'rest_api', 'routers', 'catalog_writes.py'))
    assert 'raise HTTPException(status_code=error.status, detail=error.detail)' in src


def test_snt03_same_key_same_body_is_202_not_created_again():
    conn = JobsConn()
    ingest = _ingest(conn)
    first = asyncio.run(ingest(idempotency_key='k1', payload=EXPORT_PAYLOAD))
    again = asyncio.run(ingest(idempotency_key='k1', payload=json.loads(json.dumps(EXPORT_PAYLOAD))))
    assert first['created'] is True and again['created'] is False
    assert first['job_id'] == again['job_id'] and len(conn.jobs) == 1


def test_snt03_same_key_different_body_is_409():
    conn = JobsConn()
    ingest = _ingest(conn)
    asyncio.run(ingest(idempotency_key='k2', payload=EXPORT_PAYLOAD))
    changed = json.loads(json.dumps(EXPORT_PAYLOAD))
    changed['tracks'][0]['e'] = 8
    with pytest.raises(CatalogError) as err:
        asyncio.run(ingest(idempotency_key='k2', payload=changed))
    assert err.value.status == 409
    assert err.value.detail == 'Idempotency key was already submitted with a different payload'
    assert len(conn.jobs) == 1


# ---- SN-T04: a 5 MB import is accepted ----

def _nginx_conf_from_dockerfile():
    text = _read(FRONTEND_DOCKERFILE)
    m = re.search(r"RUN echo '(server \{.*?\n\})' > /etc/nginx/conf\.d/default\.conf", text, re.S)
    assert m, 'frontend/Dockerfile no longer writes the nginx server block with echo'
    return re.sub(r'\\\n', '\n', m.group(1))


def _size(value):
    m = re.fullmatch(r'(\d+)([kKmMgG]?)', value)
    return int(m.group(1)) * {'': 1, 'k': 1024, 'm': MB, 'g': 1024 * MB}[m.group(2).lower()]


def _locations(conf):
    out = []
    for m in re.finditer(r'location\s+(=|~\*?|\^~)?\s*(\S+)\s*\{([^{}]*)\}', conf):
        out.append({'mod': m.group(1) or '', 'pattern': m.group(2), 'body': m.group(3)})
    return out


def _body_limit_for(conf, uri):
    """nginx location choice: exact, then longest prefix (^~ stops), then first regex, else longest prefix."""
    locs = _locations(conf)
    outside = re.sub(r'location\s+[^{]*\{[^{}]*\}', '', conf)
    m = re.search(r'client_max_body_size\s+(\w+);', outside)
    server_limit = _size(m.group(1)) if m else MB  # nginx default 1m
    chosen = next((l for l in locs if l['mod'] == '=' and l['pattern'] == uri), None)
    if not chosen:
        prefixes = [l for l in locs if l['mod'] in ('', '^~') and uri.startswith(l['pattern'])]
        best = max(prefixes, key=lambda l: len(l['pattern']), default=None)
        regex = next((l for l in locs if l['mod'].startswith('~')
                      and re.search(l['pattern'], uri, re.I if l['mod'] == '~*' else 0)), None)
        chosen = best if (best and best['mod'] == '^~') or not regex else regex
    m = re.search(r'client_max_body_size\s+(\w+);', chosen['body'])
    return chosen, (_size(m.group(1)) if m else server_limit)


def _dialog_max_mb():
    m = re.search(r'const LIBRARY_MAX_MB = (\d+);', _read(IMPORT_DIALOG))
    assert m, 'LIBRARY_MAX_MB not found in LibraryImportDialog.tsx'
    return int(m.group(1))


def test_snt04_frontend_nginx_lets_the_ingest_limit_through():
    chosen, limit = _body_limit_for(_nginx_conf_from_dockerfile(), '/api/v1/library/ingest')
    assert chosen['pattern'] == '/api/' and 'rest-api:8082' in chosen['body']
    assert limit >= _dialog_max_mb() * MB >= 5 * MB, f'nginx allows {limit} bytes'


def test_snt04_dialog_posts_to_ingest_with_file_hash_key_and_maps_413():
    src = _read(IMPORT_DIALOG)
    assert _dialog_max_mb() >= 5
    assert "fetch('/api/v1/library/ingest'" in src and "'Idempotency-Key': fileHash" in src
    assert re.search(r"res\.status === 413\)\s*\{\s*throw new Error\('Upload exceeds the maximum file size limit \(50 MB\)'\)", src)


def test_snt04_a_5mb_payload_is_accepted_by_the_ingest_handler():
    filler = 'x' * 1000
    tracks = [dict(EXPORT_TRACK, id=f'h:{i:012x}', t=f'Fixture Title {i}', note=filler) for i in range(5200)]
    payload = dict(EXPORT_PAYLOAD, tracks=tracks)
    size = len(json.dumps(payload).encode())
    assert 5 * MB <= size < _dialog_max_mb() * MB
    conn = JobsConn()
    ingest = _ingest(conn)
    first = asyncio.run(ingest(idempotency_key='big', payload=payload))
    again = asyncio.run(ingest(idempotency_key='big', payload=payload))  # the dialog's retry of the same file
    assert first['created'] is True and again['created'] is False and first['status'] == 'queued'


@pytest.mark.skip(reason=f'POST a 5 MB library.json through the frontend nginx (127.0.0.1:3006) and expect 202: {LIVE}')
def test_snt04_live_5mb_import_through_nginx_is_202():
    pass


@pytest.mark.skip(reason=f'run the library_ingest job and read energy, rotation, pillar and ISRC back from Postgres: {LIVE}')
def test_snt03_live_ingest_rows_keep_energy_rotation_pillar_isrc():
    pass


# ---- SN-T08: transitions/1 feed ----

def _transitions_schema():
    return json.loads(_read(TRANSITIONS_CONTRACT))


def test_snt08_contract_is_a_valid_v1_schema():
    import jsonschema
    schema = _transitions_schema()
    jsonschema.Draft7Validator.check_schema(schema)
    assert schema['properties']['version']['enum'] == ['1.0.0']
    assert set(schema['required']) == {'version', 'exported_at', 'count', 'transitions'}
    assert set(schema['properties']['transitions']['items']['required']) == {'from_track_id', 'to_track_id', 'count'}


def test_snt08_route_shape_and_registration():
    tree = ast.parse(_read(TRANSITIONS_ROUTER))
    router = next(n for n in tree.body if isinstance(n, ast.Assign) and n.targets[0].id == 'router')
    assert "prefix='/api/v1/transitions'" in ast.unparse(router.value)
    assert _decorators(TRANSITIONS_ROUTER, 'export_transitions') == ["router.get('/export')"]
    args = {a.arg: ast.unparse(d) for a, d in zip(_function_node(TRANSITIONS_ROUTER, 'export_transitions').args.args,
                                                  _function_node(TRANSITIONS_ROUTER, 'export_transitions').args.defaults)}
    assert args == {'limit': 'Query(100, ge=1, le=5000)', 'offset': 'Query(0, ge=0)', 'min_count': 'Query(1, ge=1)'}
    assert any(isinstance(n, ast.FunctionDef) and n.name == 'register' for n in tree.body)  # router_registry mounts it


class TransitionsConn:
    def __init__(self, rows):
        self.rows, self.calls = rows, []

    async def fetch(self, query, *args):
        self.calls.append((query, args))
        return self.rows


TRANSITION_ROWS = [
    {'from_track_id': str(uuid.UUID(int=1)), 'to_track_id': str(uuid.UUID(int=2)), 'count': 4, 'bpm_diff': 1.5,
     'harmonic_compatible': True, 'quality_score': 0.8, 'sources': ['fixture_source'], 'from_artist': 'Fixture A',
     'from_title': 'One', 'to_artist': 'Fixture B', 'to_title': 'Two'},
    {'from_track_id': str(uuid.UUID(int=3)), 'to_track_id': str(uuid.UUID(int=4)), 'count': 1, 'bpm_diff': None,
     'harmonic_compatible': None, 'quality_score': None, 'sources': None, 'from_artist': None,
     'from_title': None, 'to_artist': None, 'to_title': None},
]


def _export(rows):
    conn = TransitionsConn(rows)
    ns = {'datetime': datetime, 'timezone': timezone, 'Query': _param_default, 'get_pool': lambda: FakePool(conn)}
    fn = _load_function(TRANSITIONS_ROUTER, 'export_transitions', ns)
    return asyncio.run(fn(limit=100, offset=0, min_count=1)), conn


def test_snt08_feed_output_satisfies_the_contract():
    import jsonschema
    feed, conn = _export(TRANSITION_ROWS)
    jsonschema.Draft7Validator(_transitions_schema()).validate(feed)
    assert feed['version'] == '1.0.0' and feed['count'] == 2
    assert feed['transitions'][0]['confidence'] == 0.9 and feed['transitions'][1]['sources'] == []
    assert conn.calls[0][1] == (1, 100, 0)  # min_count, limit, offset bound as parameters


@pytest.mark.xfail(strict=True, raises=AssertionError,
                   reason='SNT08-ISRC: the v1 contract and the export carry no ISRC, so the feed cannot be matched to library ISRCs')
def test_snt08_feed_carries_isrcs_for_library_matching():
    item = _transitions_schema()['properties']['transitions']['items']['properties']
    assert {'from_isrc', 'to_isrc'} <= set(item), 'contract has no from_isrc/to_isrc'
    assert 'isrc' in ' '.join(_read(TRANSITIONS_ROUTER).split()).lower(), 'export query selects no isrc'


@pytest.mark.skip(reason=f'GET /api/v1/transitions/export against Postgres and validate every page against the contract: {LIVE}')
def test_snt08_live_feed_for_library_isrcs():
    pass
