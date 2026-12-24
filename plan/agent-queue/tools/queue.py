"""Persistent, proposal-only queue.

Store (WQ00203, rule Q026): when qdb/queue-db.json says "mode": "authoritative" for the current branch, the
queue database qdb/queue.db is the source of truth; QUEUE.md and .runtime/<branch>/state.json are regenerated
from it as read-only views after every change. Any other branch, and "mode": "shadow", keep the older store:
QUEUE.md catalog plus branch-local state.json (Q011), with queue.db rebuilt by the Queue Monitor."""
import argparse
import ast
import contextlib
import difflib
import hashlib
import io
import json
import os
import re
from pathlib import Path
import sys
import tempfile
import time
import tokenize
import uuid
import copy
import shutil
import socket
import sqlite3
import subprocess
from datetime import datetime, timezone

HERE = Path(__file__).resolve().parents[1]
MARK = '\n<!-- AUTHORITATIVE STATE -->\n'
STATES = {'Ready', 'In progress', 'Waiting', 'Done', 'Retired', 'Split'}
QDB_WRITER = 'tools/queue.py'
QDB_SCHEMA_VERSION = 1
# See ADR-074: mirror qdb.py schema plus state_meta/claims/batches for byte-exact rebuild
QDB_SCHEMA = '''
CREATE TABLE meta(k TEXT PRIMARY KEY, v TEXT);
CREATE TABLE tasks(id TEXT PRIMARY KEY, seq INTEGER, title TEXT, type TEXT, state TEXT, agent TEXT, priority INTEGER,
  folders TEXT, item TEXT, done_when TEXT, depends TEXT, origin TEXT, parent TEXT, added TEXT, completed TEXT,
  run_notes TEXT, verify_state TEXT, verified_by TEXT, verified_at TEXT, raw TEXT);
CREATE INDEX tasks_state ON tasks(state, priority);
CREATE TABLE status(seq INTEGER PRIMARY KEY, at TEXT, item TEXT, folder TEXT, state TEXT, built TEXT,
  evidence TEXT, rollback TEXT, left_for TEXT, raw TEXT);
CREATE TABLE state_meta(k TEXT PRIMARY KEY, v TEXT);
CREATE TABLE claims(seq INTEGER PRIMARY KEY, token TEXT, agent TEXT, released TEXT, raw TEXT);
CREATE TABLE batches(seq INTEGER PRIMARY KEY, id TEXT, state TEXT, raw TEXT);
'''


def text_digest(text):
    return hashlib.sha256(text.encode('utf8')).hexdigest()


def private_dir():
    # See ADR-074: keep private temp copies off shared VM mounts that block deletion
    base = os.environ.get('QDB_TMP') or ('/tmp' if os.path.isdir('/tmp') and os.access('/tmp', os.W_OK) else None)
    return tempfile.TemporaryDirectory(prefix='snqdb_', dir=base)


def replace_retrying(source, target):
    # See ADR-074: retry os.replace on Windows PermissionError while readers copy queue.db
    for attempt in range(20):
        try:
            os.replace(source, target)
            return
        except PermissionError:
            if attempt == 19:
                raise
            time.sleep(0.25)


def now():
    return datetime.now(timezone.utc).isoformat()


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest() if path.is_file() else None


def current_host():
    try:
        return socket.gethostname() or 'unknown'
    except OSError:
        return 'unknown'


def resolve_session(explicit=None, env=None):
    """Return session token for integrator fencing (WQ03289): rcw- basename of $HOME when present,
    else explicit --session value; never hostname or parent PID. Missing ids return 'unfenced'."""
    environ = os.environ if env is None else env
    home_val = environ.get('HOME', '')
    base = os.path.basename(home_val.rstrip('/\\')) if home_val else ''
    if base.startswith('rcw-'):
        return base
    if explicit is not None:
        val = str(explicit).strip()
        if val:
            return val
    return 'unfenced'


def same_fenced_session(left, right):
    return bool(left and right and left != 'unfenced' and right != 'unfenced' and left == right)


def norm_rel_path(value):
    path_str = re.sub(r'/+', '/', str(value or '').replace('\\', '/'))
    while path_str.startswith('./'):
        path_str = path_str[2:]
    return path_str.strip('/')


def norm_manifest_items(items):
    normalized = []
    for item in items or []:
        entry = dict(item)
        if 'path' in entry:
            entry['path'] = norm_rel_path(entry['path'])
        normalized.append(entry)
    return normalized


PRECHECK_SCRIPT_EXTS = {'.sh', '.bash', '.py', '.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs', '.mts', '.cts'}
PRECHECK_TS_JS_EXTS = {'.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs', '.mts', '.cts'}
POSIX_SHELL_PATTERNS = (
    ('cp -r', re.compile(r"(?:^|[;&|()\s`'\"])cp\s+(?:-[A-Za-z]*[rRa][A-Za-z]*|--recursive)\b")),
    ('rm -rf', re.compile(r"(?:^|[;&|()\s`'\"])rm\s+(?:-[A-Za-z]*[rf][A-Za-z]*|--recursive|--force)\b")),
    ('ln -s', re.compile(r"(?:^|[;&|()\s`'\"])ln\s+(?:-[A-Za-z]*s[A-Za-z]*|--symbolic)\b")),
)
HARD_TMP_SLASH_RE = re.compile(r"(?:^|[\s'\"`=:(])/tmp/")


def _check_posix_argv(vals):
    if not vals:
        return []
    prog = os.path.basename(norm_rel_path(vals[0]))
    flags = [s for s in vals[1:] if s.startswith('-')]
    out = []
    if prog == 'cp' and any((not f.startswith('--') and any(c in f[1:] for c in 'rRa')) or f == '--recursive' for f in flags):
        out.append("POSIX-only shell command 'cp -r'")
    elif prog == 'rm' and any((not f.startswith('--') and any(c in f[1:] for c in 'rf')) or f in ('--recursive', '--force') for f in flags):
        out.append("POSIX-only shell command 'rm -rf'")
    elif prog == 'ln' and any((not f.startswith('--') and 's' in f[1:]) or f == '--symbolic' for f in flags):
        out.append("POSIX-only shell command 'ln -s'")
    return out


def _py_docstring_positions(tree):
    pos = set()
    for node in ast.walk(tree):
        if isinstance(node, (ast.Module, ast.ClassDef, ast.FunctionDef, ast.AsyncFunctionDef)):
            if node.body and isinstance(node.body[0], ast.Expr) and isinstance(node.body[0].value, ast.Constant) and isinstance(node.body[0].value.value, str):
                st = node.body[0].value
                pos.add((st.lineno, st.col_offset))
    return pos


def check_staged_script_windows_safe(rel, raw):
    """Inspect a staged file for CRLF (.sh/.py), POSIX-only shell commands, and hard-coded /tmp/ paths (WQ03287)."""
    ext = Path(rel).suffix.lower()
    issues = []
    if ext in {'.sh', '.py'} and (b'\r\n' in raw or b'\r' in raw):
        issues.append(f'{rel}: CRLF line endings in staged {ext} file (must use LF)')
    if ext not in PRECHECK_SCRIPT_EXTS:
        return issues
    src = raw.decode('utf8', errors='replace').replace('\r\n', '\n').replace('\r', '\n')
    if ext == '.py':
        doc_pos = set()
        try:
            tree = ast.parse(src)
            doc_pos = _py_docstring_positions(tree)
        except SyntaxError:
            tree = None
        if tree is not None:
            for node in ast.walk(tree):
                if isinstance(node, (ast.List, ast.Tuple)):
                    vals = [e.value for e in node.elts if isinstance(e, ast.Constant) and isinstance(e.value, str)]
                    if vals and len(vals) == len(node.elts):
                        for msg in _check_posix_argv(vals):
                            issues.append(f'{rel}:{getattr(node, "lineno", 1)}: {msg}')
        uses_tmp_helper = bool(re.search(r'\b(?:tempfile|TMPDIR)\b', src))
        src_lines = src.splitlines()
        try:
            tokens = list(tokenize.generate_tokens(io.StringIO(src).readline))
        except (tokenize.TokenError, IndentationError):
            tokens = []
        for tok in tokens:
            if tok.type == tokenize.COMMENT or (tok.type == tokenize.STRING and tok.start in doc_pos):
                continue
            if tok.type == tokenize.STRING:
                try:
                    val = ast.literal_eval(tok.string)
                except Exception:
                    val = tok.string
                if isinstance(val, bytes):
                    val = val.decode('utf8', errors='replace')
                if isinstance(val, str):
                    for label, pat in POSIX_SHELL_PATTERNS:
                        if pat.search(val):
                            issues.append(f"{rel}:{tok.start[0]}: POSIX-only shell command '{label}'")
                    line_txt = src_lines[tok.start[0] - 1] if 0 < tok.start[0] <= len(src_lines) else ''
                    if '/tmp/' in val and not (uses_tmp_helper and ('TMPDIR' in line_txt or 'tempfile' in line_txt)):
                        issues.append(f"{rel}:{tok.start[0]}: hard-coded '/tmp/' path without tempfile or TMPDIR")
        return issues
    if ext in {'.sh', '.bash'}:
        for idx, line in enumerate(src.splitlines(), 1):
            if re.match(r'^\s*#', line):
                continue
            for label, pat in POSIX_SHELL_PATTERNS:
                if pat.search(line):
                    issues.append(f"{rel}:{idx}: POSIX-only shell command '{label}'")
        return issues
    if ext in PRECHECK_TS_JS_EXTS:
        cleaned = re.sub(r'/\*.*?\*/', lambda m: '\n' * m.group(0).count('\n'), src, flags=re.S)
        uses_tmp_helper = bool(re.search(r'\b(?:TMPDIR|tmpdir|tempfile)\b', cleaned))
        for idx, line in enumerate(cleaned.splitlines(), 1):
            if re.match(r'^\s*//', line) or not line.strip():
                continue
            for label, pat in POSIX_SHELL_PATTERNS:
                if pat.search(line):
                    issues.append(f"{rel}:{idx}: POSIX-only shell command '{label}'")
            if HARD_TMP_SLASH_RE.search(line) and not (uses_tmp_helper and ('TMPDIR' in line or 'tmpdir' in line)):
                issues.append(f"{rel}:{idx}: hard-coded '/tmp/' path without TMPDIR")
    return issues



SNAPSHOT_EXCLUDED = {'node_modules', '.git', '.runtime', 'test-results', 'playwright-report', 'dist', '__pycache__'}


def walk_pruned(source, excluded):
    """Yield every path under source like rglob('*'), but never descend into excluded folders.

    Same files as the old rglob-then-filter loop (excluded parts were filtered anyway); skipping the
    walk into node_modules avoids ~30k stat calls, which took minutes over a mounted drive.
    """
    for directory, folders, files in os.walk(source):
        folders[:] = sorted(f for f in folders if f not in excluded)
        base = Path(directory)
        for name in folders + sorted(files):
            yield base / name

TABLE_HEAD = '\n| ID | State | Priority | Task |\n'
RULE_ROW = re.compile(r'^\| (Q\d{3}) \|')
RULE_ROW_LOOSE = re.compile(r'^\|\s*(Q\d{3})\s*\|')
MIN_TMP_FREE_BYTES = 250 * 1024 * 1024
MIN_ROOT_FREE_BYTES = 512 * 1024 * 1024
PREFLIGHT_CACHE_TTL = 900.0
ROUTE_DESC_RE = re.compile(r'(?:^|[\s(`])/(?:graph|sets|library|login|pipeline|settings|tracks|camelot|ai-setlists)\b|\broute\b', re.I)


def atomic(path, text):
    path.parent.mkdir(parents=True, exist_ok=True)
    previous_mode = path.stat().st_mode if path.exists() else None
    fd, name = tempfile.mkstemp(dir=path.parent, prefix='.write-')
    try:
        with os.fdopen(fd, 'wb') as stream:
            stream.write(text.encode('utf8') if isinstance(text, str) else text)
            stream.flush()
            os.fsync(stream.fileno())
        if previous_mode is not None:
            os.chmod(name, previous_mode)
        os.replace(name, path)
    finally:
        if os.path.exists(name):
            os.unlink(name)


class Queue:
    def __init__(self, directory=HERE):
        self.home = Path(directory).resolve()
        self.config = json.loads((self.home / 'config.json').read_text(encoding='utf8'))
        self.root = (self.home / self.config['project_root']).resolve()
        branch = subprocess.run(['git', '-C', str(self.root), 'symbolic-ref', '--short', 'HEAD'], capture_output=True, text=True)
        detached = subprocess.run(['git', '-C', str(self.root), 'rev-parse', 'HEAD'], capture_output=True, text=True)
        self.branch = branch.stdout.strip() or detached.stdout.strip() or 'local'
        self.runtime = self.home / '.runtime' / hashlib.sha256(self.branch.encode()).hexdigest()[:20]
        self.runtime.mkdir(parents=True, exist_ok=True)
        self.qdb = self.home / 'qdb'
        self._auth = None
        self._generation = None  # See ADR-074: optimistic generation guard refuses save if another writer moved queue.db
        self._resolved_cache = {}
        self.mutex_wait = 0.0
        for item in (
            self.config.get('read_only', [])
            + self.config.get('forbidden', [])
            + self.config.get('writable', [])
            + [p for items in self.config.get('role_writable', {}).values() for p in items]
        ):
            self._resolve_path(item)

    def _resolve_path(self, rel):
        """Resolve a project-relative path once per Queue instance."""
        cached = self._resolved_cache.get(rel)
        if cached is None:
            cached = (self.root / rel).resolve()
            self._resolved_cache[rel] = cached
        return cached

    def qdb_config(self):
        try:
            return json.loads((self.qdb / 'queue-db.json').read_text(encoding='utf8'))
        except (OSError, ValueError):
            return {}

    def authoritative(self):
        # See ADR-074: one SQLite queue.db per checkout branch (default main)
        config = self.qdb_config()
        return config.get('mode') == 'authoritative' and config.get('branch', 'main') == self.branch

    def read_db(self, meta_only=False):
        """Read qdb/queue.db from a private copy, never the shared file itself. None if it is absent or was not
        written by this tool (a shadow build by the Queue Monitor); then state.json, the full mirror, is used."""
        path = self.qdb / 'queue.db'
        if not path.is_file():
            return None
        with private_dir() as tmp:
            local = Path(tmp) / 'queue.db'
            shutil.copyfile(path, local)
            connection = sqlite3.connect(local.as_uri() + '?mode=ro&immutable=1', uri=True)
            try:
                try:
                    meta = dict(connection.execute('SELECT k, v FROM meta'))
                except sqlite3.DatabaseError:
                    meta = {}
                if meta.get('writer') != QDB_WRITER:
                    return None
                if connection.execute('PRAGMA quick_check').fetchone()[0] != 'ok':
                    raise ValueError('qdb/queue.db failed its integrity check; set qdb/queue-db.json mode to shadow (state.json is a full mirror)')
                if meta_only:
                    return None, meta
                extra = {k: json.loads(v) for k, v in connection.execute('SELECT k, v FROM state_meta')}
                rows = dict(tasks=[json.loads(r) for (r,) in connection.execute('SELECT raw FROM tasks ORDER BY seq')],
                            events=[json.loads(r) for (r,) in connection.execute('SELECT raw FROM status ORDER BY seq')],
                            claims=[json.loads(r) for (r,) in connection.execute('SELECT raw FROM claims ORDER BY seq')],
                            batches=[json.loads(r) for (r,) in connection.execute('SELECT raw FROM batches ORDER BY seq')])
            except sqlite3.DatabaseError as error:
                raise ValueError(f'qdb/queue.db unreadable ({error}); set qdb/queue-db.json mode to shadow (state.json is a full mirror)') from error
            finally:
                connection.close()
        state = {}
        for key in extra.pop('_key_order'):
            state[key] = rows[key] if key in rows else extra[key]
        return state, meta

    def write_db(self, state, state_text, force=False):
        """Write the whole state to a private temp database (journal_mode=TRUNCATE), copy it beside
        qdb/queue.db and rename it over the shared file. Called inside the .mutex only."""
        current = self.read_db(meta_only=True)
        meta = current[1] if current else {}
        if current and not force and meta.get('generation') != self._generation:
            raise ValueError('BUSY: queue database changed since it was loaded; retry the command')
        generation = str(int(meta.get('generation', '0')) + 1)
        self.qdb.mkdir(parents=True, exist_ok=True)
        with private_dir() as tmp:
            local = Path(tmp) / 'queue.db'
            connection = sqlite3.connect(local)
            try:
                connection.execute('PRAGMA journal_mode=TRUNCATE')
                connection.execute('PRAGMA synchronous=FULL')
                connection.executescript(QDB_SCHEMA)
                for seq, t in enumerate(state['tasks']):
                    # See ADR-074: match qdb.py shadow build columns so read commands stay compatible
                    connection.execute('INSERT INTO tasks(id, seq, title, type, state, agent, priority, folders, item, done_when, depends, origin, parent, added, completed, run_notes, raw) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)', (
                        t['id'], seq, ' '.join(t.get('description', '').split())[:160], t.get('type', ''), t.get('state', ''),
                        t.get('role') or t.get('owner') or '', t.get('priority'), '; '.join(t.get('resources') or []),
                        t.get('description', ''), json.dumps(t.get('criteria') or '', ensure_ascii=False),
                        ' '.join(t.get('dependencies') or []), t.get('origin', ''), '', t.get('added') or '',
                        t.get('completed') or '', json.dumps(t.get('notes') or '', ensure_ascii=False), json.dumps(t, ensure_ascii=False)))
                for seq, e in enumerate(state['events']):
                    connection.execute('INSERT INTO status VALUES(?,?,?,?,?,?,?,?,?,?)', (
                        seq, e.get('timestamp', ''), ' '.join(e.get('tasks') or []) + ' ' + e.get('run', ''), '', e.get('outcome', ''),
                        e.get('summary', '') or e.get('note', ''), json.dumps(e.get('evidence', ''), ensure_ascii=False), '', '',
                        json.dumps(e, ensure_ascii=False)))
                for seq, c in enumerate(state['claims']):
                    connection.execute('INSERT INTO claims VALUES(?,?,?,?,?)', (seq, c['token'], c['agent'], c.get('released'), json.dumps(c, ensure_ascii=False)))
                for seq, b in enumerate(state.get('batches', [])):
                    connection.execute('INSERT INTO batches VALUES(?,?,?,?)', (seq, b['id'], b.get('state'), json.dumps(b, ensure_ascii=False)))
                extra = {k: v for k, v in state.items() if k not in {'tasks', 'events', 'claims', 'batches'}}
                extra['_key_order'] = list(state)
                connection.executemany('INSERT INTO state_meta VALUES(?,?)', [(k, json.dumps(v, ensure_ascii=False)) for k, v in extra.items()])
                info = dict(schema=str(QDB_SCHEMA_VERSION), queue='songnodes', mode='authoritative', writer=QDB_WRITER, branch=self.branch,
                            built_at=now(), source_dir=str(self.home), digest='', duplicate_ids='0', generation=generation,
                            source_files=json.dumps(['qdb/queue.db (written by tools/queue.py)']),
                            state_sha=text_digest(state_text), prev_state_sha=meta.get('state_sha', ''))
                connection.executemany('INSERT INTO meta VALUES(?,?)', info.items())
                connection.commit()
                if connection.execute('PRAGMA integrity_check').fetchone()[0] != 'ok':
                    raise ValueError('New queue database failed its integrity check; nothing was replaced')
            finally:
                connection.close()
            fd, name = tempfile.mkstemp(dir=self.qdb, prefix='.write-')
            try:
                with os.fdopen(fd, 'wb') as stream:
                    stream.write(local.read_bytes())
                    stream.flush()
                    os.fsync(stream.fileno())
                replace_retrying(name, self.qdb / 'queue.db')
            finally:
                if os.path.exists(name):
                    os.unlink(name)
        self._generation = generation
        config = self.qdb_config()
        config.update(built_at=now(), writer=QDB_WRITER, generation=int(generation), tasks=len(state['tasks']),
                      ready=sum(t['state'] == 'Ready' for t in state['tasks']))
        config.setdefault('branch', self.branch)
        config['note'] = 'queue.db is written only by tools/queue.py in authoritative mode. Read with qdb.py (Queue Monitor folder). Never edit queue.db or this file by hand; change mode with queue.py qdb-import --state.'
        atomic(self.qdb / 'queue-db.json', json.dumps(config, indent=2))

    @contextlib.contextmanager
    def mutex(self):
        with open(self.home / '.mutex', 'a+b') as stream:
            deadline = time.monotonic() + self.mutex_wait
            while True:
                try:
                    stream.seek(0)
                    if os.name == 'nt':
                        import msvcrt
                        msvcrt.locking(stream.fileno(), msvcrt.LK_NBLCK, 1)
                    else:
                        import fcntl
                        fcntl.flock(stream, fcntl.LOCK_EX | fcntl.LOCK_NB)
                    break
                except OSError as error:
                    if time.monotonic() >= deadline:
                        raise ValueError('BUSY: queue metadata') from error
                    time.sleep(0.25)
            try:
                yield
            finally:
                stream.seek(0)
                if os.name == 'nt':
                    msvcrt.locking(stream.fileno(), msvcrt.LK_UNLCK, 1)
                else:
                    fcntl.flock(stream, fcntl.LOCK_UN)

    def load(self, legacy=False):
        text = (self.home / 'QUEUE.md').read_text(encoding='utf8')
        state = json.loads(text.split(MARK, 1)[1].removeprefix('```json\n').rsplit('\n```', 1)[0])
        catalog = state
        self._auth = not legacy and self.authoritative()
        self._generation = None
        stored = self.read_db() if self._auth else None
        if stored:
            state, meta = stored
            self._generation = meta.get('generation')
            path = self.runtime / 'state.json'
            mirror = hashlib.sha256(path.read_bytes()).hexdigest() if path.exists() else None
            # See ADR-074: allow one-write crash lag (prev_state_sha) but reject external state.json edits
            if mirror is not None and mirror not in {meta.get('state_sha'), meta.get('prev_state_sha')}:
                raise ValueError('state.json changed outside the queue database; adopt it with `qdb-import --state authoritative` or return to the older store with `qdb-import --state shadow`')
        elif (self.runtime / 'state.json').exists():
            state = json.loads((self.runtime / 'state.json').read_text(encoding='utf8'))
        if state is not catalog:
            # See ADR-074: merge Git QUEUE.md branch tasks without overwriting active runtime state
            by_id = {t['id']: t for t in state['tasks']}
            for task in catalog['tasks']:
                if task['id'] not in by_id:
                    state['tasks'].append(task)
                elif by_id[task['id']]['origin'] != task['origin']:
                    raise ValueError('Catalog ID collision; reconcile branch imports before continuing')
            state['next_id'] = max(state['next_id'], catalog['next_id'])
        tasks = state['tasks']
        if len({t['id'] for t in tasks}) != len(tasks) or any(t['state'] not in STATES for t in tasks):
            raise ValueError('Malformed task records or duplicate IDs')
        return state

    def render(self, state):
        """The two generated views, as text: state.json (full mirror) and QUEUE.md (portable catalog)."""
        state_text = json.dumps(state, indent=2)
        # See ADR-074: strip active leases so Git transports definitions and terminal outcomes only
        catalog = copy.deepcopy(state)
        catalog['claims'] = []
        catalog['events'] = [e for e in catalog['events'] if e['outcome'] in {'added', 'completed', 'retired', 'split', 'owner-map-corrected', 'retired-resources-released'}]
        for task in catalog['tasks']:
            if task['state'] not in {'Done', 'Retired', 'Split'}:
                task['state'] = 'Ready'
            task.update(owner=None, claim=None, started=None)
        state = catalog
        rules = (self.home / 'GOVERNANCE.md').read_text(encoding='utf8')
        table = TABLE_HEAD + '| --- | --- | --- | --- |\n'
        for task in state['tasks']:
            table += f"| {task['id']} | {task['state']} | {task['priority']} | {task['description'].replace('|', '/').replace(chr(10), ' ')} |\n"
        return state_text, rules + table + MARK + '```json\n' + json.dumps(state, indent=2) + '\n```\n'

    def rendered_rules(self):
        """The GOVERNANCE.md text the current QUEUE.md was rendered from, or None before the first render (WQ00210)."""
        path = self.home / 'QUEUE.md'
        if not path.exists():
            return None
        text = path.read_text(encoding='utf8')
        cut = text.find(TABLE_HEAD)
        return text[:cut] if cut >= 0 else None

    # See ADR-074: WQ00220/Q033 rule table rows are immutable except status written by rule command
    @staticmethod
    def rule_rows(text):
        rows = {}
        for line in text.split('\n'):
            if RULE_ROW_LOOSE.match(line):
                cells = [' '.join(c.split()) for c in line.strip().strip('|').split('|')]
                rows[cells[0]] = dict(text=cells[1], source=cells[2], status=cells[3] if len(cells) > 3 else None)
        return rows

    @staticmethod
    def with_status_column(rules):
        """Add the Status column once (WQ00220 migration). Every rule named in a later rule's 'Supersedes ...' sentence is
        marked partly superseded, never fully: old wording cannot say whether the whole rule was replaced (Q036 'supersedes'
        and 'extends' Q032), and a rule wrongly hidden from CURRENT-RULES.md costs more than one shown with a pointer.
        From here on `rule --supersedes` marks a full supersession explicitly."""
        lines = rules.split('\n')
        if any(line.startswith('| Rule |') and 'Status' in line for line in lines):
            return rules
        partly, full = {}, {}
        for line in lines:
            m = RULE_ROW_LOOSE.match(line)
            if m:
                text = line.split('|')[2].strip()
                for sentence in re.findall(r'Supersedes (.*?)(?::|;|\.\s|$)', text):
                    for old in re.findall(r'(?<![A-Za-z])Q\d{3}\b', sentence):
                        partly.setdefault(old, []).append(m.group(1))
        out = []
        for line in lines:
            if line.startswith('| Rule |'):
                line = line.rstrip() + ' Status |'
            elif line.startswith('| --- | --- | --- |') and line.count('|') == 4:
                line = line.rstrip() + ' --- |'
            elif RULE_ROW_LOOSE.match(line) and line.count('|') == 4:
                rid = RULE_ROW_LOOSE.match(line).group(1)
                status = f'Superseded by {full[rid]}' if rid in full else 'Active' + (', partly superseded by ' + ', '.join(sorted(set(partly[rid]))) if rid in partly else '')
                line = line.rstrip() + f' {status} |'
            out.append(line)
        return '\n'.join(out)

    def current_rules(self, rules):
        """CURRENT-RULES.md: the rules agents follow now (WQ00220). Fully superseded rules are left out; the full
        table in GOVERNANCE.md stays the permanent record."""
        rows = self.rule_rows(rules)
        text = ('# Current queue rules\n\nGenerated by tools/queue.py from GOVERNANCE.md on every write; never edit by hand.\n'
                'Rules marked "partly superseded" are read together with the rule named. Full history and precedence: GOVERNANCE.md.\n\n'
                '| Rule | Requirement | Status |\n| --- | --- | --- |\n')
        for rid, row in sorted(rows.items()):
            if (row['status'] or 'Active').startswith('Superseded'):
                continue
            text += f"| {rid} | {row['text']} | {row['status'] or 'Active'} |\n"
        return text

    def rule(self, state, agent, rule_id, text, source, supersedes=None, partly=None):
        """WQ00210/WQ00220: add a numbered rule row to GOVERNANCE.md and set the Status of the rules it supersedes.
        The file is written by save() in the same write as the views."""
        supersedes, partly = list(supersedes or []), list(partly or [])
        governance = self.home / 'GOVERNANCE.md'
        before = governance.read_text(encoding='utf8')
        rules = self.with_status_column(before)
        rows = self.rule_rows(rules)
        if not re.fullmatch(r'Q\d{3}', rule_id or ''):
            raise ValueError('Rule id is Q followed by three digits, for example Q033')
        if rule_id in rows:
            raise ValueError(f'Rule {rule_id} already exists; rule numbers are permanent, supersede it with a new id')
        missing = [r for r in supersedes + partly if r not in rows]
        if missing:
            raise ValueError('Superseded rule does not exist: ' + ', '.join(missing))
        dead = [r for r in supersedes + partly if (rows[r]['status'] or '').startswith('Superseded')]
        if dead:
            raise ValueError('Already fully superseded: ' + ', '.join(dead))
        text, source = (text or '').strip(), (source or '').strip()
        if not text or not source:
            raise ValueError('Rule text (--text) and source (--source: date and who asked) are required')
        if any(ch in value for value in (text, source) for ch in '|\r\n'):
            raise ValueError('Rule text and source are one table cell each: no | and no line breaks')
        named = supersedes + partly
        if named and not text.startswith('Supersedes'):
            text = f"Supersedes {', '.join(named)}{' in part' if partly and not supersedes else ''}. {text}"
        lines = rules.split('\n')
        at = None
        for i, line in enumerate(lines):
            m = RULE_ROW.match(line)
            if not m:
                continue
            at = i + 1
            rid = m.group(1)
            cells = line.split('|')
            if rid in supersedes:
                cells[4] = f' Superseded by {rule_id} '
            elif rid in partly:
                status = cells[4].strip()
                status = status + (f', {rule_id}' if 'partly superseded by' in status else f', partly superseded by {rule_id}')
                cells[4] = f' {status} '
            lines[i] = '|'.join(cells)
        lines.insert(at if at is not None else len(lines), f'| {rule_id} | {text} | {source} | Active |')
        self._pending_rules = (before, '\n'.join(lines))
        note = f'{rule_id} added to GOVERNANCE.md' + (f" (supersedes {', '.join(supersedes)})" if supersedes else '') + (f" (partly supersedes {', '.join(partly)})" if partly else '')
        self.event(state, agent, [], 'rule-added', note)
        return dict(rule=rule_id, supersedes=supersedes, partly=partly)

    def rule_status(self, state, agent, rule_id, status, note):
        """`rule --rule-id Qn --status TEXT --note WHY` (WQ00220): correct a rule's Status cell only. Text and source never
        change. Allowed: Active, 'Active, partly superseded by Qa, Qb' or 'Superseded by Qa' naming existing later rules."""
        if not note:
            raise ValueError('Exact reason required in --note')
        governance = self.home / 'GOVERNANCE.md'
        before = governance.read_text(encoding='utf8')
        rules = self.with_status_column(before)
        rows = self.rule_rows(rules)
        if rule_id not in rows:
            raise ValueError(f'Rule {rule_id} does not exist')
        m = re.fullmatch(r'Active|Active, partly superseded by (Q\d{3}(?:, Q\d{3})*)|Superseded by (Q\d{3})', status or '')
        named = re.findall(r'Q\d{3}', status or '')
        if not m or any(n not in rows or n <= rule_id for n in named):
            raise ValueError('Status is Active, "Active, partly superseded by Qa, Qb" or "Superseded by Qa", naming existing later rules')
        lines = rules.split('\n')
        for i, line in enumerate(lines):
            hit = RULE_ROW.match(line)
            if hit and hit.group(1) == rule_id:
                cells = line.split('|')
                cells[4] = f' {status} '
                lines[i] = '|'.join(cells)
        self._pending_rules = (before, '\n'.join(lines))
        self.event(state, agent, [], 'rule-status', f'{rule_id} status set to {status}: {note}')
        return dict(rule=rule_id, status=status)

    def check_hand_edit(self, rendered, current):
        """WQ00220: a hand edit may add prose, whitespace or a new row (re-rendered and logged); it may not change, remove or renumber an existing rule."""
        old, new = self.rule_rows(self.with_status_column(rendered)), self.rule_rows(self.with_status_column(current))
        removed = sorted(set(old) - set(new))
        changed = sorted(r for r in set(old) & set(new) if old[r] != new[r])
        if removed or changed:
            raise ValueError('GOVERNANCE.md was edited by hand: ' + '; '.join(filter(None, [
                'rules removed or renumbered ' + ', '.join(removed) if removed else '',
                'rule text, source or status changed ' + ', '.join(changed) if changed else ''])) +
                '. Rules are permanent (Q033): restore those rows (the last rendered text is the start of QUEUE.md) and use `queue.py rule`')

    def save(self, state, force=False, full_views=False):
        governance = self.home / 'GOVERNANCE.md'
        pending, self._pending_rules = getattr(self, '_pending_rules', None), None
        if pending is None:
            # See ADR-074: note GOVERNANCE.md prose edits (WQ00210) and refuse rule-row edits (WQ00220)
            rendered = self.rendered_rules()
            if rendered is not None and governance.exists():
                current = governance.read_text(encoding='utf8')
                if rendered != current:
                    self.check_hand_edit(rendered, current)
                    self.event(state, 'queue-tool', [], 'rules-rerendered', 'GOVERNANCE.md prose changed outside the rule command since QUEUE.md was last rendered; views re-rendered from the current file (WQ00210)')
        self.validate(state)
        if pending:
            atomic(governance, pending[1])  # See ADR-074: write GOVERNANCE.md before render and restore prior text if save fails
        try:
            state_text, queue_text = self.render(state)
            if self._auth if self._auth is not None else self.authoritative():
                self.write_db(state, state_text, force)  # See ADR-074: commit authoritative SQLite store before regenerating markdown/JSON views
        except BaseException:
            if pending:
                atomic(governance, pending[0])
            raise
        atomic(self.runtime / 'state.json', state_text)
        atomic(self.home / 'QUEUE.md', queue_text)
        atomic(self.home / 'CURRENT-RULES.md', self.current_rules((self.home / 'GOVERNANCE.md').read_text(encoding='utf8')))
        self.views(state, True) if full_views else self.views(state)

    def rule_check(self, state):
        """`rule --check` (WQ00220): 1 when a re-render would change QUEUE.md, state.json or CURRENT-RULES.md."""
        state_text, queue_text = self.render(state)
        rules = (self.home / 'GOVERNANCE.md').read_text(encoding='utf8')
        expected = {'QUEUE.md': (self.home / 'QUEUE.md', queue_text), 'state.json': (self.runtime / 'state.json', state_text),
                    'CURRENT-RULES.md': (self.home / 'CURRENT-RULES.md', self.current_rules(rules))}
        stale = [name for name, (path, text) in expected.items() if not path.exists() or path.read_text(encoding='utf8') != text]
        return dict(in_sync=not stale, stale=stale)

    def qdb_import(self, target=None):
        """Operator cut-over (WQ00203). Inside the mutex: write queue.db from the older store, rebuild the views
        from the database and compare them byte for byte with the files on disk, and only if identical set the
        mode (target 'authoritative'). target 'shadow' only sets the mode back; state.json is a full mirror."""
        if target not in {None, 'authoritative', 'shadow'}:
            raise ValueError('qdb-import --state takes authoritative or shadow')
        config = self.qdb_config()
        if target == 'shadow':
            config.update(mode='shadow', note='Shadow: QUEUE.md and .runtime state.json are the store; the Queue Monitor rebuilds queue.db. Never edit by hand.')
            atomic(self.qdb / 'queue-db.json', json.dumps(config, indent=2))
            return dict(mode='shadow', branch=self.branch)
        state = self.load(legacy=True)
        self.validate(state)
        before = {name: (path.read_bytes() if path.exists() else None) for name, path in [('state.json', self.runtime / 'state.json'), ('QUEUE.md', self.home / 'QUEUE.md')]}
        self.write_db(state, self.render(state)[0], force=True)
        stored, meta = self.read_db()
        self.validate(stored)
        after = dict(zip(['state.json', 'QUEUE.md'], [text.encode('utf8') for text in self.render(stored)]))
        identical = {name: before[name] == after[name] for name in before}
        result = dict(tasks=len(stored['tasks']), events=len(stored['events']), claims=len(stored['claims']), generation=int(meta['generation']),
                      identical=identical, branch=self.branch, mode=config.get('mode', 'shadow'))
        if target == 'authoritative':
            if not all(identical.values()):
                raise ValueError('Regenerated views differ from the files on disk; mode left unchanged: ' + json.dumps(identical))
            config = self.qdb_config()
            config.update(mode='authoritative', branch=self.branch)
            atomic(self.qdb / 'queue-db.json', json.dumps(config, indent=2))  # See ADR-074: flip queue-db.json mode last after byte-identical verification
            result['mode'] = 'authoritative'
        return result

    def views(self, state, full=False):
        """Regenerate the per-record view files. Only files whose text changed since the last write, or that are
        missing, are written: rewriting all of them took over two minutes per command on the mounted laptop drive.
        views-manifest.json holds the digest of each file as last written and is saved last, so an interrupted
        write is repeated by the next command. `repair` ignores it and rewrites everything."""
        for folder in ['locks', 'reports', 'done', 'batch', 'retired-register']:
            (self.runtime / folder).mkdir(exist_ok=True)
        manifest_path = self.runtime / 'views-manifest.json'
        previous = {}
        if not full:
            try:
                previous = json.loads(manifest_path.read_text(encoding='utf8'))
            except (OSError, ValueError):
                previous = {}
            if not isinstance(previous, dict):
                previous = {}
        wanted = {'runtime/STATUS.md': '# Branch-local run history\n' + ''.join(json.dumps(e) + '\n' for e in state['events'])}
        for claim in state['claims']:
            wanted['runtime/locks/' + claim['token'] + '.claim'] = json.dumps(claim, indent=2)
            if claim.get('released'):
                wanted['runtime/locks/' + claim['token'] + '.release'] = json.dumps({'released': claim['released'], 'reason': claim.get('reason')})
        for task in state['tasks']:
            if task['state'] in {'Done', 'Retired'}:
                folder = 'done' if task['state'] == 'Done' else 'retired-register'
                wanted[f"runtime/{folder}/{task['id']}.json"] = json.dumps(task, indent=2)
                if task['state'] == 'Done':
                    wanted[f"home/reports/completed/{task['id']}.json"] = json.dumps(task['completion'], indent=2)
        for batch in state.get('batches', []):
            wanted[f"runtime/batch/{batch['id']}.json"] = json.dumps(batch, indent=2)
        bases = {'runtime': self.runtime, 'home': self.home}
        listing, current = {}, {}
        for name, text in wanted.items():
            base, _, rel = name.partition('/')
            path = bases[base] / rel
            if path.parent not in listing:
                listing[path.parent] = set(os.listdir(path.parent)) if path.parent.is_dir() else set()
            current[name] = text_digest(text)
            if previous.get(name) != current[name] or path.name not in listing[path.parent]:
                atomic(path, text)
        if current != previous:
            atomic(manifest_path, json.dumps(current))

    def resource(self, value):
        if value in {'_folder', '_shared', '_apply'}:
            return value
        kind, separator, value = value.partition(':')
        if not separator or kind not in {'file', 'folder'}:
            raise ValueError('Use file:path, folder:path, or a special resource')
        value = norm_rel_path(value)
        path = self._resolve_path(value)
        if not path.is_relative_to(self.root):
            raise ValueError('Path escapes project')
        for item in self.config['read_only'] + self.config['forbidden']:
            boundary = self._resolve_path(item)
            if path.is_relative_to(boundary) or (kind == 'folder' and boundary.is_relative_to(path)):
                raise ValueError(f'Protected boundary: {item}')
        scoped = [item for items in self.config.get('role_writable', {}).values() for item in items]
        if not any(path.is_relative_to(self._resolve_path(item)) for item in self.config['writable'] + scoped):
            raise ValueError('Path is outside writable boundaries')
        return kind + ':' + path.relative_to(self.root).as_posix()

    def role_scope(self, resource):
        # See ADR-074: enforce Q028 role_writable path ownership restrictions
        if not resource.startswith(('file:', 'folder:')):
            return None
        path = self._resolve_path(resource.partition(':')[2])
        roles = {role for role, items in self.config.get('role_writable', {}).items() for item in items if path.is_relative_to(self._resolve_path(item))}
        return roles or None

    def check_role_scope(self, task):
        for resource in task['resources']:
            roles = self.role_scope(resource)
            if roles and task['role'] not in roles:
                raise ValueError(f"Path {resource} is limited to role {', '.join(sorted(roles))} (Q028)")

    def resolve(self, values):
        resources = []
        for value in values:
            resources.extend(self.config['build_units'].get(value, [value]))
        return sorted({self.resource(value) for value in resources})

    def conflict(self, left, right):
        if left == '_folder' or right == '_folder' or left == right:
            return True
        if left.startswith('_') or right.startswith('_'):
            return False
        lk, lp = left.split(':', 1)
        rk, rp = right.split(':', 1)
        a, b = self._resolve_path(lp), self._resolve_path(rp)
        return a == b or (lk == 'folder' and b.is_relative_to(a)) or (rk == 'folder' and a.is_relative_to(b))

    def event(self, state, agent, tasks, outcome, note, resources=(), evidence=None, session=None):
        entry = dict(timestamp=now(), timezone=self.config['timezone'], run=agent,
                     tasks=tasks, resources=list(resources), outcome=outcome,
                     changed=note, verification=evidence, rollback=None, remaining=note)
        if session is not None:
            entry['session'] = session
        state['events'].append(entry)

    def add(self, state, records, agent='planner'):
        added = []
        origins = {t['origin']: t['id'] for t in state['tasks']}
        for record in records:
            if record['origin'] in origins:
                continue
            resources = self.resolve(record['resources'])
            if any(d not in {t['id'] for t in state['tasks']} for d in record.get('dependencies', [])):
                raise ValueError('Dependency does not exist')
            task = dict(type='deviation', dependencies=[], priority=2, role='frontend', notes=[], evidence=[], rollback=None)
            task.update(record)
            if task['role'] not in self.config['roles']:
                raise ValueError('Unknown role')
            task['resources'] = resources
            self.check_role_scope(task)
            task.update(id=f"WQ{state['next_id']:05d}-{uuid.uuid4().hex}", state='Ready', owner=None, claim=None,
                        resources=resources, added=now(), started=None, updated=now(), completed=None)
            state['next_id'] += 1
            state['tasks'].append(task)
            origins[task['origin']] = task['id']
            added.append(task['id'])
        self.event(state, agent, added, 'added', 'Imported task records')
        return added

    def owner(self, state, token, agent):
        claim = next((c for c in state['claims'] if c['token'] == token), None)
        if not claim or claim.get('released') or claim['agent'] != agent:
            raise ValueError('Not current owner; token released, recovered or unknown')
        return claim

    def latest_staged_session(self, state, task_id):
        for past in reversed(state['claims']):
            if task_id in past.get('tasks', []) and 'Proposal staged' in (past.get('reason') or ''):
                rep_path = self.runtime / 'reports' / (past['token'] + '.json')
                if rep_path.is_file():
                    try:
                        rep_sess = json.loads(rep_path.read_text(encoding='utf8')).get('session')
                        if rep_sess:
                            return rep_sess
                    except (OSError, ValueError):
                        pass
                if past.get('session'):
                    return past['session']
        return 'unfenced'

    def _disk_free_bytes(self, target):
        probe = Path(target)
        while not probe.exists() and probe.parent != probe:
            probe = probe.parent
        return shutil.disk_usage(probe).free

    def task_needs_browser(self, task_rec, extra_resources=()):
        role = task_rec.get('role')
        if role == 'e2e':
            return True
        if role != 'frontend':
            return False
        observation = task_rec.get('observation')  # a dict with a path on observed deviations, free text on most rows
        if (isinstance(observation, dict) and observation.get('path')) or task_rec.get('route') or task_rec.get('changes_route'):
            return True
        try:
            resolved = self.resolve(list(task_rec.get('resources') or []) + list(extra_resources or []))
        except ValueError:
            resolved = list(task_rec.get('resources') or []) + list(extra_resources or [])
        if any(r.startswith(('file:frontend/', 'folder:frontend/')) or r.endswith(('.tsx', '.jsx', '.html')) for r in resolved):
            return True
        return bool(ROUTE_DESC_RE.search(task_rec.get('description') or ''))

    def _probe_chromium(self):
        node_paths = [p for p in (os.environ.get('NODE_PATH') or '').split(os.pathsep) if p]
        for cand in (self.root / 'frontend/node_modules', Path('D:/tools/playwright/node_modules')):
            if cand.is_dir() and str(cand) not in node_paths:
                node_paths.append(str(cand))
        env = dict(os.environ)
        if node_paths:
            env['NODE_PATH'] = os.pathsep.join(node_paths)
        script = (
            "const {chromium}=require('playwright');"
            "(async()=>{const b=await chromium.launch({headless:true});"
            "console.log('playwright-node '+b.version());await b.close();})()"
            ".catch(e=>{console.error(e&&e.message?e.message:String(e));process.exit(1);});"
        )
        try:
            proc = subprocess.run(['node', '-e', script], capture_output=True, text=True, env=env, timeout=45)
            if proc.returncode == 0:
                return True, (proc.stdout or '').strip() or 'playwright-node ok'
            node_err = ((proc.stderr or '') + ' ' + (proc.stdout or '')).strip()[:240]
        except (OSError, subprocess.SubprocessError) as exc:
            node_err = str(exc)[:240]
        py_script = (
            "from playwright.sync_api import sync_playwright\n"
            "with sync_playwright() as p:\n"
            "    b = p.chromium.launch(headless=True)\n"
            "    print('playwright-python ' + b.version)\n"
            "    b.close()\n"
        )
        try:
            proc = subprocess.run([sys.executable, '-c', py_script], capture_output=True, text=True, timeout=45)
            if proc.returncode == 0:
                return True, (proc.stdout or '').strip() or 'playwright-python ok'
            py_err = ((proc.stderr or '') + ' ' + (proc.stdout or '')).strip()[:240]
        except (OSError, subprocess.SubprocessError) as exc:
            py_err = str(exc)[:240]
        return False, f'Chromium unavailable (node: {node_err or "failed"}; python: {py_err or "failed"})'

    def preflight(self, state=None, ids=None, role=None, check_browser=None, extra_resources=()):
        """Check TMPDIR (>=250 MB), repo root (>=512 MB), and Playwright Chromium (15-min per-host cache) (WQ03285)."""
        host = current_host()
        tmpdir = Path(os.environ.get('TMPDIR') or tempfile.gettempdir())
        tmp_free = self._disk_free_bytes(tmpdir)
        root_free = self._disk_free_bytes(self.root)
        checks = {
            'tmpdir_disk': dict(
                ok=tmp_free >= MIN_TMP_FREE_BYTES,
                path=str(tmpdir),
                free_bytes=tmp_free,
                min_bytes=MIN_TMP_FREE_BYTES,
                detail=f'{tmp_free // (1024 * 1024)} MB free on TMPDIR (min {MIN_TMP_FREE_BYTES // (1024 * 1024)} MB)',
            ),
            'root_disk': dict(
                ok=root_free >= MIN_ROOT_FREE_BYTES,
                path=str(self.root),
                free_bytes=root_free,
                min_bytes=MIN_ROOT_FREE_BYTES,
                detail=f'{root_free // (1024 * 1024)} MB free on repo root (min {MIN_ROOT_FREE_BYTES // (1024 * 1024)} MB)',
            ),
        }
        if check_browser is not None:
            need_browser = bool(check_browser)
        elif ids and state is not None:
            integration = 'apply' in self.config['roles'].get(role or '', [])
            by_id = {t['id']: t for t in state['tasks']}
            picked = [by_id[i] for i in ids if i in by_id]
            need_browser = (not integration) and (role == 'e2e' or any(self.task_needs_browser(t, extra_resources=extra_resources) for t in picked))
        else:
            need_browser = True
        if need_browser:
            cache_path = self.runtime / 'preflight-cache.json'
            cached_hit = None
            if cache_path.is_file():
                try:
                    cached = json.loads(cache_path.read_text(encoding='utf8'))
                    entry = cached.get(host) if isinstance(cached, dict) else None
                    if isinstance(entry, dict) and entry.get('ok') and (time.time() - float(entry.get('checked_at', 0))) < PREFLIGHT_CACHE_TTL:
                        cached_hit = entry
                except (OSError, ValueError, TypeError):
                    cached_hit = None
            if cached_hit is not None:
                checks['chromium'] = dict(ok=True, cached=True, detail=cached_hit.get('detail', 'cached ok'))
            else:
                ok_chr, detail_chr = self._probe_chromium()
                checks['chromium'] = dict(ok=ok_chr, cached=False, detail=detail_chr)
                if ok_chr:
                    try:
                        existing = json.loads(cache_path.read_text(encoding='utf8')) if cache_path.is_file() else {}
                        if not isinstance(existing, dict):
                            existing = {}
                    except (OSError, ValueError):
                        existing = {}
                    existing[host] = dict(ok=True, detail=detail_chr, checked_at=time.time())
                    atomic(cache_path, json.dumps(existing, indent=2))
        else:
            checks['chromium'] = dict(ok=True, skipped=True, detail='not required for non-route task')
        failed = [name for name, item in checks.items() if not item['ok']]
        return dict(ok=not failed, host=host, failed=failed, checks=checks)

    def _require_preflight(self, state, ids, role, extra_resources=()):
        report = self.preflight(state=state, ids=ids, role=role, extra_resources=extra_resources)
        if not report['ok']:
            details = '; '.join(f"{name}: {report['checks'][name].get('detail', 'failed')}" for name in report['failed'])
            if 'chromium' in report['failed']:
                details += '. In the device VM run: bash plan/agent-queue/tools/vm_browser.sh, then claim again'
            raise ValueError(f"PREFLIGHT FAILED ({', '.join(report['failed'])}): {details}")

    def widen_claim(self, state, agent, token, add_paths, ids=None, session=None):
        """Widen an active claim in place under the same token (WQ03288): resolve and role-check all added paths,
        apply _shared when touching shared_sources, refuse retired or conflicting paths all-or-nothing, snapshot
        baselines for newly added files, and update both claim['resources'] and the claimed task(s)' resources."""
        if not token:
            raise ValueError('claim --add-paths requires --claim TOKEN')
        if not add_paths:
            raise ValueError('claim --add-paths requires at least one resource')
        claim = self.owner(state, token, agent)
        if session is not None:
            sess = resolve_session(session)
            if same_fenced_session(claim.get('session'), sess) is False and claim.get('session') not in {None, 'unfenced'} and sess != 'unfenced':
                raise ValueError('Session mismatch on active claim')
        claimed_ids = list(claim['tasks'])
        if ids is not None:
            if not ids or not set(ids) <= set(claimed_ids):
                raise ValueError('Named --tasks must belong to the open claim being widened')
            target_ids = list(dict.fromkeys(ids))
        else:
            target_ids = claimed_ids
        claimed_tasks = {t['id']: t for t in state['tasks'] if t['id'] in set(claimed_ids)}
        target_tasks = [claimed_tasks[tid] for tid in target_ids]
        added_resolved = self.resolve(add_paths)
        for task_rec in target_tasks:
            cand_resources = sorted(set(task_rec['resources']) | {r for r in added_resolved if r != '_shared'})
            self.check_role_scope({'role': task_rec['role'], 'resources': cand_resources})
        self._require_preflight(state, target_ids, claim.get('role', 'frontend'), extra_resources=added_resolved)
        combined_resources = sorted(set(claim['resources']) | set(added_resolved))
        if any(self.conflict(r, 'file:' + p) for r in combined_resources for p in self.config['shared_sources']):
            combined_resources = sorted(set(combined_resources + ['_shared']))
        if any(self.conflict(r, retired) for r in combined_resources for retired in state.get('retired_resources', [])):
            raise ValueError('Retired resource cannot be claimed')
        for other in state['claims']:
            if not other.get('released') and other['token'] != token and any(self.conflict(a, b) for a in combined_resources for b in other['resources']):
                raise ValueError('BUSY: conflicting resources')
        new_baselines = {}
        raw_snapshots = {}
        for resource in added_resolved:
            if resource.startswith('file:'):
                rel = resource[5:]
                if rel not in claim['baseline'] and rel not in new_baselines:
                    full = self.root / rel
                    data = full.read_bytes() if full.is_file() else None
                    new_baselines[rel] = hashlib.sha256(data).hexdigest() if data is not None else None
                    if data is not None:
                        raw_snapshots[rel] = data
            elif resource.startswith('folder:'):
                folder_full = self.root / resource[7:]
                if folder_full.exists():
                    for path in folder_full.rglob('*'):
                        if path.is_file():
                            rel = path.relative_to(self.root).as_posix()
                            self.resource('file:' + rel)
                            if rel not in claim['baseline'] and rel not in new_baselines:
                                data = path.read_bytes()
                                new_baselines[rel] = hashlib.sha256(data).hexdigest()
                                raw_snapshots[rel] = data
        for rel, data in raw_snapshots.items():
            target = self.runtime / 'reports' / claim['token'] / 'baseline' / rel
            atomic(target, data)
            if digest(target) != new_baselines[rel]:
                raise ValueError('Baseline changed during snapshot')
        claim['resources'] = combined_resources
        claim['baseline'].update(new_baselines)
        claim['heartbeat'] = time.time()
        task_add = {r for r in added_resolved if r != '_shared'} if '_shared' not in add_paths else set(added_resolved)
        for task_rec in target_tasks:
            task_rec['resources'] = sorted(set(task_rec['resources']) | task_add)
            task_rec['updated'] = now()
        self.event(state, agent, target_ids, 'widened', 'Claim resources widened: ' + ', '.join(added_resolved), combined_resources, session=claim.get('session'))
        return claim

    def claim_resources(self, tasks):
        """Everything a claim on these tasks locks, including _shared when a shared source is touched."""
        resources = self.resolve([r for t in tasks for r in t['resources']])
        if any(self.conflict(r, 'file:' + p) for r in resources for p in self.config['shared_sources']):
            resources = sorted(set(resources + ['_shared']))
        return resources

    def busy_with(self, state, resources, ignore=None):
        """Raise BUSY naming the run, tasks and path in the way, and how long that run has been silent."""
        for other in state['claims']:
            if other.get('released') or other['token'] == ignore:
                continue
            hit = next((a for a in resources for b in other['resources'] if self.conflict(a, b)), None)
            if hit:
                silent = int(max(0.0, time.time() - float(other['heartbeat'])) // 60)
                raise ValueError(f"BUSY: conflicting resources; {hit} is held by {other['agent']} for "
                                 f"{', '.join(i.split('-')[0] for i in other['tasks'])}, last heartbeat {silent} min ago")

    def staged_claim(self, state, task_id):
        """The claim whose staged proposal this task still waits on, or None."""
        if not any(t['id'] == task_id and t['state'] in {'Waiting', 'In progress'} for t in state['tasks']):
            return None
        for past in reversed(state['claims']):
            if task_id not in past.get('tasks', []) or past.get('role') == 'integrator' or not past.get('released'):
                continue
            return past if (past.get('reason') or '').startswith('Proposal staged') else None
        return None

    def proposal_problem(self, state, staged):
        """Why a staged proposal can no longer be verified and applied, or None when it can."""
        after = state['claims'][state['claims'].index(staged) + 1:]
        if any(c.get('role') == 'integrator' and set(c['tasks']) == set(staged['tasks']) and (c.get('reason') or '').startswith('Verification failed') for c in after):
            return 'its verification failed'
        path = self.runtime / 'reports' / (staged['token'] + '.json')
        try:
            report = json.loads(path.read_text(encoding='utf8'))
        except (OSError, ValueError):
            return 'its staged report is missing'
        for item in norm_manifest_items(report.get('outputs', [])):
            if digest(self.root / item['path']) != item['baseline']:
                return f"{item['path']} changed since it was staged"
        for rel, value in (report.get('shared') or {}).items():
            if digest(self.root / norm_rel_path(rel)) != value:
                return f'shared source {norm_rel_path(rel)} changed since it was staged'
        return None

    def next_work(self, state, roles, session=None, limit=3):
        """What a run can take now (read only). `verify` lists staged proposals another run built; `build` lists
        trains, sets of rows that change the same file, best first; `skipped` counts what is not offered and why.
        Every offer passes the same dependency, hold, retired-path and lock checks as `claim`."""
        sess = resolve_session(session)
        done = {t['id'] for t in state['tasks'] if t['state'] == 'Done'}
        open_tasks = [t for t in state['tasks'] if t['state'] in {'Ready', 'Waiting', 'In progress'}]
        known = {t['id']: t for t in state['tasks']}
        settings = self.config.get('next', {})
        cloud = {self.resource(r) for r in settings.get('cloud_lane', [])}
        hubs = [self.resource(r) for r in settings.get('hub_files', [])]
        max_rows, max_checks, max_files = settings.get('max_rows', 6), settings.get('max_checks', 30), settings.get('max_files', 10)
        skipped, blockers = {}, {}

        def skip(reason):
            skipped[reason] = skipped.get(reason, 0) + 1

        live = [c for c in state['claims'] if not c.get('released')]
        dead = [c for c in live if time.time() - float(c['heartbeat']) > self.config['stale_seconds']]
        active = [c for c in live if c not in dead]
        retired = state.get('retired_resources', [])
        lock_cache = {}

        def locked(resources):
            for r in resources:
                if r not in lock_cache:
                    lock_cache[r] = ('its path is retired (planner: release-retired)' if any(self.conflict(r, x) for x in retired) else
                                     'its files are held by a live claim' if any(self.conflict(r, x) for c in active for x in c['resources']) else None)
                if lock_cache[r]:
                    return lock_cache[r]
            return None

        dependents = {}
        for t in open_tasks:
            for d in t['dependencies']:
                dependents.setdefault(d, []).append(t['id'])
        frees = {}

        def freed(ident):
            if ident not in frees:
                seen, stack = set(), list(dependents.get(ident, []))
                while stack:
                    cur = stack.pop()
                    if cur not in seen:
                        seen.add(cur)
                        stack.extend(dependents.get(cur, []))
                frees[ident] = len(seen)
            return frees[ident]

        verify, rebuild, seen_tokens, pool = [], [], set(), []
        for t in open_tasks:
            staged = self.staged_claim(state, t['id']) if t['state'] == 'Waiting' else None
            if t['role'] == 'human':
                skip('for Markus')
            elif t['state'] == 'In progress':
                skip('already being worked on')
            elif staged:
                if staged['token'] in seen_tokens:
                    continue
                seen_tokens.add(staged['token'])
                rows = [known[i] for i in staged['tasks']]
                problem = self.proposal_problem(state, staged)
                if problem:
                    rebuild.append(dict(tasks=[r['id'] for r in rows], built_by=staged['agent'], reason=problem,
                                        then=f"transition --agent RUN --state Ready --tasks {' '.join(r['id'] for r in rows)} --note \"Rebuild on the current file: {problem}\""))
                elif same_fenced_session(self.latest_staged_session(state, t['id']), sess):
                    skip('staged by this session; another run checks it')
                elif locked(self.claim_resources(rows)):
                    skip('staged, but ' + locked(self.claim_resources(rows)))
                else:
                    verify.append(dict(tasks=[r['id'] for r in rows], proposal=staged['token'], built_by=staged['agent'],
                                       title=rows[0]['description'][:140]))
            elif t['state'] == 'Waiting':
                skip('on hold: handed back twice for the same reason' if t.get('hold') else 'waiting (see its notes)')
            elif not set(t['dependencies']) <= done:
                skip('waits on another open row')
                for d in t['dependencies']:
                    if d not in done:
                        blockers[d] = freed(d)
            elif t['role'] not in roles:
                skip('needs role ' + t['role'])
            elif cloud and t['resources'] and set(t['resources']) <= cloud:
                skip('left to the nightly cloud run')
            else:
                reason = locked(self.claim_resources([t]))
                if reason:
                    skip(reason)
                else:
                    pool.append(t)

        def is_check(t):
            return len(t['resources']) == 1 and t['resources'][0].startswith('file:tests/design-system/checks/')

        by_priority = settings.get('order') != 'unblock-first'  # unblock-first: rows that free others, other work, rule checks
        pool.sort(key=lambda t: (t['priority'], -freed(t['id']), t['id']) if by_priority else (is_check(t), -freed(t['id']), t['priority'], t['id']))

        def layer(t):
            m = re.search(r'\((dom|lint|ast|visual)[,)]', t['description'])
            return {'ast': 'lint'}.get(m.group(1), m.group(1)) if m else ''

        own = {t['id']: {r for r in t['resources'] if r not in hubs} for t in pool}
        trains, used = [], set()
        for seed in pool:
            if len(trains) >= limit:
                break
            if seed['id'] in used:
                continue
            rows = [seed]
            if is_check(seed):
                rows = [t for t in pool if t['id'] not in used and t['role'] == seed['role'] and t['resources'] == seed['resources'] and layer(t) == layer(seed)][:max_checks]
            else:
                files = set(seed['resources'])
                for t in pool:
                    if len(rows) >= max_rows:
                        break
                    if t is seed or t['id'] in used or t['role'] != seed['role'] or is_check(t) or not own[t['id']] & own[seed['id']]:
                        continue
                    if len(files | set(t['resources'])) <= max(max_files, len(seed['resources'])):
                        rows.append(t)
                        files |= set(t['resources'])
            used.update(t['id'] for t in rows)
            trains.append(dict(role=seed['role'], priority=seed['priority'], rows=len(rows), frees=sum(freed(t['id']) for t in rows),
                               needs_browser=any(self.task_needs_browser(t) for t in rows),
                               tasks=[t['id'] for t in rows], files=sorted({r for t in rows for r in t['resources']}),
                               titles=[f"{t['id'].split('-')[0]}: {t['description'][:110]}" for t in rows[:max_rows]]))
        top = sorted(((n, d) for d, n in blockers.items()), reverse=True)[:10]
        return dict(answer='VERIFY' if verify else 'FREE' if trains else 'REBUILD' if rebuild else 'NOTHING',
                    verify=verify[:limit], rebuild=rebuild, build=trains, claimable=len(pool), skipped=skipped,
                    most_wanted=[dict(id=d.split('-')[0], frees=n, state=known[d]['state'], role=known[d]['role'], title=known[d]['description'][:100]) for n, d in top],
                    dead_claims=[dict(agent=c['agent'], tasks=c['tasks'], silent_minutes=int((time.time() - c['heartbeat']) // 60)) for c in dead])

    def claim(self, state, agent, ids, role='frontend', session=None, claim_token=None, add_paths=None):
        if add_paths is not None:
            return self.widen_claim(state, agent, claim_token, add_paths, ids=ids, session=session)
        tasks = [next(t for t in state['tasks'] if t['id'] == ident) for ident in ids]
        done = {t['id'] for t in state['tasks'] if t['state'] == 'Done'}
        integration = 'apply' in self.config['roles'].get(role, [])
        if not tasks or len(set(ids)) != len(ids) or any(t['state'] not in ({'Ready', 'Waiting'} if integration else {'Ready'}) or (t['role'] != role and not integration) or not set(t['dependencies']) <= done for t in tasks):
            raise ValueError('Task is not eligible for this role')
        self._require_preflight(state, ids, role)
        sess = resolve_session(session)
        host = current_host()
        if integration:
            for task_rec in tasks:
                if task_rec['state'] == 'Waiting':
                    stager_sess = self.latest_staged_session(state, task_rec['id'])
                    if same_fenced_session(stager_sess, sess):
                        raise ValueError(f"Same-session integrator claim refused: session {sess} staged {task_rec['id']} and cannot integrate it")
        resources = self.claim_resources(tasks)
        if any(self.conflict(r, retired) for r in resources for retired in state.get('retired_resources', [])):
            raise ValueError('Retired resource cannot be claimed')
        self.busy_with(state, resources)
        claim = dict(token=uuid.uuid4().hex, agent=agent, host=host, session=sess, tasks=ids, resources=resources, started=now(), heartbeat=time.time())
        claim['baseline'] = {r[5:]: digest(self.root / r[5:]) for r in resources if r.startswith('file:')}
        for resource in resources:
            if resource.startswith('folder:'):
                for path in (self.root / resource[7:]).rglob('*'):
                    if path.is_file():
                        rel = path.relative_to(self.root).as_posix()
                        self.resource('file:' + rel)
                        claim['baseline'][rel] = digest(path)
        claim['shared'] = {p: digest(self.root / p) for p in self.config['shared_sources']}
        claim['role'] = role
        for path, expected in claim['baseline'].items():
            if expected is not None:
                target = self.runtime / 'reports' / claim['token'] / 'baseline' / path
                atomic(target, (self.root / path).read_bytes())
                if digest(target) != expected:
                    raise ValueError('Baseline changed during snapshot')
        state['claims'].append(claim)
        for task in tasks:
            task.update(state='In progress', owner=agent, claim=claim['token'], started=now(), updated=now())
        ev_note = 'All resources acquired' + (' (session: unfenced)' if sess == 'unfenced' else '')
        self.event(state, agent, ids, 'started', ev_note, resources, session=sess)
        return claim

    def check_dependencies(self, state, ident, dependencies):
        known = {t['id']: t for t in state['tasks']}
        if any(d not in known or d == ident or known[d]['state'] in {'Retired', 'Split'} for d in dependencies):
            raise ValueError('Dependency does not exist, is the task itself, or never becomes Done')
        graph = {t['id']: list(t['dependencies']) for t in state['tasks']}
        graph[ident] = list(dependencies)
        seen, stack = set(), list(dependencies)
        while stack:
            cur = stack.pop()
            if cur == ident:
                raise ValueError('Dependencies make a cycle')
            if cur not in seen:
                seen.add(cur)
                stack.extend(graph.get(cur, []))

    def wait_on(self, state, tasks, blockers):
        for task in tasks:
            wanted = list(dict.fromkeys(list(task['dependencies']) + list(blockers)))
            self.check_dependencies(state, task['id'], wanted)
            task['dependencies'] = wanted

    @staticmethod
    def same_reason(left, right):
        left, right = (re.sub(r'[^a-z ]+', ' ', re.sub(r'\b(?:wq)?\d[\w:.-]*', ' ', text.lower())).split() for text in (left, right))
        return bool(left) and difflib.SequenceMatcher(None, left, right, autojunk=False).ratio() >= 0.8

    def release(self, state, token, agent, note, waiting=False, tasks=None, blockers=None, rebuild=False):
        claim = self.owner(state, token, agent)
        if tasks is not None:
            if not tasks or len(set(tasks)) != len(tasks) or not set(tasks) <= set(claim['tasks']):
                raise ValueError('release --tasks names tasks of this claim')
        part = tasks is not None and set(tasks) != set(claim['tasks'])
        ids = [i for i in claim['tasks'] if tasks is None or i in tasks]
        leaving = [t for t in state['tasks'] if t['id'] in set(ids)]
        if part and claim.get('role') == 'integrator':
            raise ValueError('An integrator claim covers one whole proposal; release all of it')
        if blockers:
            if waiting:
                raise ValueError('A staged proposal does not wait on another task')
            self.wait_on(state, leaving, blockers)
        resources = claim['resources']
        if part:
            claim['tasks'] = [i for i in claim['tasks'] if i not in ids]
            kept = self.claim_resources([t for t in state['tasks'] if t['id'] in set(claim['tasks'])])
            resources = [r for r in claim['resources'] if r not in kept]
            claim['resources'] = kept
            claim['heartbeat'] = time.time()
        else:
            claim.update(released=now(), reason=note)
        automatic = note.startswith(('stopped: no heartbeat', 'credit stop', 'Recovered by '))
        held = []
        for task in leaving:
            target = 'Waiting' if waiting else 'Ready'
            if not waiting and not blockers and not rebuild:
                if claim.get('role') == 'integrator':
                    if self.staged_claim(state, task['id']):
                        target = 'Waiting'
                elif not automatic:
                    earlier = [e['changed'] for e in state['events'] if e['outcome'] == 'partial' and task['id'] in e['tasks']]
                    if any(self.same_reason(note, text) for text in earlier):
                        target = 'Waiting'
                        task['hold'] = dict(reason=note, since=now())
                        held.append(task['id'])
            task.update(state=target, owner=None, claim=None, updated=now())
            task['notes'].append(note)
        self.event(state, agent, ids, 'waiting' if waiting else 'partial', note, resources)
        return dict(released=ids, still_held=claim['tasks'] if part else [], waits_on=list(blockers or []), on_hold=held)

    def housekeep(self, state, agent='operator', keep=None):
        """Release every active claim with no heartbeat for more than stale_seconds back to Ready
        with note 'stopped: no heartbeat', fencing the old token from heartbeat, stage, verify and apply (WQ03286)."""
        cutoff = float(self.config['stale_seconds'])
        now_ts = time.time()
        released = []
        kept = 0
        for claim in state['claims']:
            if claim.get('released') or claim['token'] == keep:
                continue
            age = max(0.0, now_ts - float(claim['heartbeat']))
            if age > cutoff:
                tasks = list(claim['tasks'])
                holder = claim['agent']
                token = claim['token']
                resources = list(claim['resources'])
                self.release(state, token, holder, 'stopped: no heartbeat')
                claim['fenced'] = True
                claim['released_by'] = agent
                state['events'][-1]['run'] = agent
                released.append(dict(token=token, agent=holder, tasks=tasks, resources=resources, silent_seconds=round(age, 1), note='stopped: no heartbeat'))
            else:
                kept += 1
        return dict(stale_seconds=int(cutoff), released=released, active_kept=kept)

    def stage(self, state, token, agent, directory, session=None, only=None, drop=None, note=None, blockers=None):
        claim = self.owner(state, token, agent)
        if any('stage' not in self.config['roles'][t['role']] for t in state['tasks'] if t['claim'] == token):
            raise ValueError('Worker role cannot stage')
        subset_mode = only is not None or drop is not None
        if blockers and not subset_mode:
            raise ValueError('stage --wait-on applies to the tasks named in --drop')
        if subset_mode:
            only_list = list(only or [])
            drop_list = list(drop or [])
            if not only_list or not drop_list:
                raise ValueError('stage subset requires both --only and --drop task ids partitioning the claim')
            if len(set(only_list)) != len(only_list) or len(set(drop_list)) != len(drop_list):
                raise ValueError('stage --only and --drop must not repeat task ids')
            if (set(only_list) & set(drop_list)) or (set(only_list) | set(drop_list)) != set(claim['tasks']):
                raise ValueError('stage --only and --drop must be disjoint and exactly partition the claimed tasks')
            kept_ids = [tid for tid in claim['tasks'] if tid in set(only_list)]
            dropped_ids = [tid for tid in claim['tasks'] if tid in set(drop_list)]
            kept_tasks = [t for t in state['tasks'] if t['id'] in set(kept_ids)]
            effective_resources = self.resolve([r for t in kept_tasks for r in t['resources']])
            if any(self.conflict(r, 'file:' + p) for r in effective_resources for p in self.config['shared_sources']):
                effective_resources = sorted(set(effective_resources + ['_shared']))
        else:
            kept_ids = list(claim['tasks'])
            dropped_ids = []
            effective_resources = list(claim['resources'])
        source = Path(directory).resolve()
        if not source.is_relative_to((self.home / 'reports').resolve()):
            raise ValueError('Proposal must be isolated under reports/')
        outputs = [p for p in source.rglob('*') if p.is_file()]
        retired = self.retirements(source)
        if not outputs and not retired:
            raise ValueError('Empty proposal')
        manifest = []
        for proposal in outputs:
            if not proposal.resolve().is_relative_to(source):
                raise ValueError('Proposal symlink escapes staging')
        baseline_map = {norm_rel_path(k): v for k, v in claim.get('baseline', {}).items()}
        for proposal in outputs:
            rel = norm_rel_path(proposal.relative_to(source).as_posix())
            resource = self.resource('file:' + rel)
            if not any(self.conflict(resource, owned) for owned in effective_resources if not owned.startswith('_')):
                raise ValueError('Undeclared proposal output')
            expected = baseline_map.get(rel)
            if (rel not in baseline_map and not any(r.startswith('folder:') and self.conflict(resource, r) for r in effective_resources)) or digest(self.root / rel) != expected:
                raise ValueError('Baseline changed or not snapshotted; reclaim exact file outputs')
            manifest.append(dict(path=rel, proposed=digest(proposal), baseline=expected))
        for rel in retired:
            rel = norm_rel_path(rel)
            # See ADR-074: rule Q027 retired files must be owned, snapshotted and unchanged
            if any(item['path'] == rel for item in manifest):
                raise ValueError(f'{rel} is both a proposal output and retired')
            if not any(self.conflict('file:' + rel, owned) for owned in effective_resources if not owned.startswith('_')):
                raise ValueError(f'Undeclared retirement: {rel} is not in the claim resources')
            expected = baseline_map.get(rel)
            if expected is None or digest(self.root / rel) != expected:
                raise ValueError(f'Retired file {rel} is missing, changed or not snapshotted; reclaim with it as a resource')
            manifest.append(dict(path=rel, proposed=None, baseline=expected, retire=True))
        if claim['shared'] != {p: digest(self.root / p) for p in self.config['shared_sources']}:
            raise ValueError('Shared source changed; rebuild under a fresh claim')
        self.require_precheck(agent, claim, [(p.relative_to(source).as_posix(), p) for p in outputs], {item['path']: item['baseline'] for item in manifest if item.get('retire')})
        for item in manifest:
            if item.get('retire'):
                continue
            target = self.runtime / 'reports' / token / 'proposal' / item['path']
            atomic(target, (source / item['path']).read_bytes())
            if digest(target) != item['proposed']:
                raise ValueError('Proposal changed during snapshot')
        sess = claim.get('session') if (claim.get('session') and claim.get('session') != 'unfenced') else resolve_session(session)
        host = claim.get('host') or current_host()
        claim['session'] = sess
        claim['host'] = host
        if subset_mode:
            drop_note = (note or '').strip() or 'Dropped from subset stage; returned to Ready'
            dropped_tasks = [t for t in state['tasks'] if t['id'] in set(dropped_ids)]
            dropped_resources = self.resolve([r for t in dropped_tasks for r in t['resources']])
            if blockers:
                self.wait_on(state, dropped_tasks, blockers)
            for dtask in dropped_tasks:
                dtask.update(state='Ready', owner=None, claim=None, updated=now())
                dtask['notes'].append(drop_note)
            claim['tasks'] = kept_ids
            claim['resources'] = effective_resources
            self.event(state, agent, dropped_ids, 'partial', drop_note, dropped_resources, session=sess)
        report = dict(claim=token, agent=agent, host=host, session=sess, tasks=kept_ids, outputs=manifest, verification='Pending; not applied', shared=claim['shared'])
        atomic(self.runtime / 'reports' / (token + '.json'), json.dumps(report, indent=2))
        for task in state['tasks']:
            if task['claim'] == token and task['id'] in set(kept_ids):
                task['evidence'].append(str((self.runtime / 'reports' / (token + '.json')).relative_to(self.home)))
        self.release(state, token, agent, 'Proposal staged; verification and integration required', waiting=True)
        state['events'][-1]['session'] = sess
        if sess == 'unfenced':
            state['events'][-1]['changed'] = 'Proposal staged (session: unfenced); verification and integration required'
        return report

    def proposal(self, state, token, agent, proposal):
        claim = self.owner(state, token, agent)
        original = next((c for c in state['claims'] if c['token'] == proposal), None)
        if not original or set(original['tasks']) != set(claim['tasks']):
            raise ValueError('Proposal does not belong to claimed tasks')
        if original.get('fenced') or original.get('reason') == 'stopped: no heartbeat':
            raise ValueError('Fenced claim token cannot be verified or applied')
        report = json.loads((self.runtime / 'reports' / (proposal + '.json')).read_text(encoding='utf8'))
        report['outputs'] = norm_manifest_items(report.get('outputs', []))
        for output in report['outputs']:
            opath = output['path']
            resource = self.resource('file:' + opath)
            if not any(self.conflict(resource, r) for r in claim['resources'] if not r.startswith('_')):
                raise ValueError('Output is outside current claim')
            if not output.get('retire') and digest(self.runtime / 'reports' / proposal / 'proposal' / opath) != output['proposed']:
                raise ValueError('Staged output changed')
            if digest(self.root / opath) != output['baseline']:
                raise ValueError('Baseline changed; rebuild proposal')
        rep_shared = {norm_rel_path(k): v for k, v in (report.get('shared') or {}).items()}
        cur_shared = {norm_rel_path(p): digest(self.root / norm_rel_path(p)) for p in self.config['shared_sources']}
        if rep_shared != cur_shared:
            raise ValueError('Shared source changed; rebuild proposal')
        return claim, report

    def _proposal_stager_session(self, state, proposal, report):
        orig = next((c for c in state['claims'] if c['token'] == proposal), {})
        rep_sess = report.get('session')
        if rep_sess and rep_sess != 'unfenced':
            return rep_sess
        orig_sess = orig.get('session')
        if orig_sess and orig_sess != 'unfenced':
            return orig_sess
        return rep_sess or orig_sess or 'unfenced'

    def _effective_claim_session(self, claim, explicit=None):
        resolved = resolve_session(explicit)
        if resolved != 'unfenced':
            return resolved
        claim_sess = claim.get('session')
        if claim_sess and claim_sess != 'unfenced':
            return claim_sess
        return 'unfenced'

    def verify(self, token, agent, proposal, session=None):
        # See ADR-074: run expensive checks outside metadata mutex and recheck ownership inside
        with self.mutex():
            state = self.load()
            claim, report = self.proposal(state, token, agent, proposal)
            if 'verify' not in self.config['roles'][claim['role']]:
                raise ValueError('Role cannot verify')
            if agent == report['agent']:
                raise ValueError('Independent verification required: the run that staged this proposal cannot verify it')
            stager_sess = self._proposal_stager_session(state, proposal, report)
            ver_sess = self._effective_claim_session(claim, session)
            if same_fenced_session(stager_sess, ver_sess):
                raise ValueError(f'Independent verification required: session {ver_sess} staged this proposal and cannot verify it')
        outputs = [(o['path'], (self.runtime / 'reports' / proposal / 'proposal' / o['path']).read_bytes(), o['proposed']) for o in report['outputs'] if not o.get('retire')]
        sandbox, results = self.isolated_checks(outputs, [o['path'] for o in report['outputs'] if o.get('retire')])
        verification = dict(proposal=proposal, agent=agent, host=claim.get('host') or current_host(), session=ver_sess, claim=token, tested=now(), sandbox=str(sandbox), results=results, passed=all(r['exit'] == 0 for r in results), outputs=report['outputs'], shared=report['shared'])
        atomic(self.runtime / 'reports' / (token + '.verification.json'), json.dumps(verification, indent=2))
        with self.mutex():
            state = self.load()
            self.owner(state, token, agent)
            try:
                self.proposal(state, token, agent, proposal)
            except ValueError as error:
                verification['passed'] = False
                verification['results'].append(dict(command=['baseline-recheck'], exit=1, stderr=str(error)))
            atomic(self.runtime / 'reports' / (token + '.verification.json'), json.dumps(verification, indent=2))
            ver_note = 'Isolated proposal checks; no source applied' + (' (session: unfenced)' if 'unfenced' in {stager_sess, ver_sess} else '')
            self.event(state, agent, claim['tasks'], 'verified' if verification['passed'] else 'verification-failed', ver_note, claim['resources'], verification, session=ver_sess)
            if not verification['passed']:
                self.release(state, token, agent, 'Verification failed; staged outputs and exact command results retained', waiting=True)
            self.save(state)
        return verification

    def isolated_checks(self, outputs, retired=()):
        """Run the configured gates on a snapshot of the inputs with the outputs overlaid
        and every retired file left out (WQ03118).

        The sandbox sits under the system temp folder on purpose: Windows rejects the
        long paths a sandbox inside .runtime produces for nested Playwright snapshots.
        """
        commands = self.config.get('verification_commands', [])
        if not commands:
            raise ValueError('No verification gates configured')
        sandbox = Path(tempfile.gettempdir()) / 'snq' / uuid.uuid4().hex[:10]
        removed = {norm_rel_path(r) for r in retired}
        outputs = [(norm_rel_path(rel), data, expected) for rel, data, expected in outputs]
        results = []
        try:
            sandbox.mkdir(parents=True)
            for item in self.config['verification_inputs']:
                source = (self.root / item).resolve()
                if not source.is_relative_to(self.root):
                    raise ValueError('Verification input escapes project')
                for path in ([source] if source.is_file() else walk_pruned(source, SNAPSHOT_EXCLUDED)):
                    if not path.is_file() or any(part in SNAPSHOT_EXCLUDED for part in path.relative_to(self.root).parts):
                        continue
                    if not path.resolve().is_relative_to(self.root):
                        raise ValueError('Verification input symlink escapes project')
                    if path.relative_to(self.root).as_posix() in removed:
                        continue
                    atomic(sandbox / path.relative_to(self.root), path.read_bytes())
            for rel, data, _ in outputs:
                atomic(sandbox / rel, data)
            for argv in [['git', '-c', 'core.longpaths=true', 'init', '--quiet'], ['git', '-c', 'core.longpaths=true', 'add', '--all']]:
                subprocess.run(argv, cwd=sandbox, check=True, capture_output=True)
            dependencies = self.root / 'frontend/node_modules'
            link = sandbox / 'frontend/node_modules'
            if dependencies.is_dir() and link.parent.is_dir():
                try:
                    os.symlink(dependencies, link, target_is_directory=True)
                except OSError:
                    if os.name != 'nt':
                        raise
                    subprocess.run(['cmd', '/c', 'mklink', '/J', str(link), str(dependencies)], check=True, capture_output=True)
            for command in commands:
                argv = [part.replace('{python}', sys.executable) for part in command]
                try:
                    run = subprocess.run(argv, cwd=sandbox, capture_output=True, text=True, encoding='utf8', errors='replace', timeout=self.config.get('verification_timeout', 300))
                    results.append(dict(command=argv, exit=run.returncode, stdout=run.stdout, stderr=run.stderr))
                except (OSError, subprocess.TimeoutExpired) as error:
                    results.append(dict(command=argv, exit=-1, stderr=str(error)))
            if any(digest(sandbox / rel) != expected for rel, _, expected in outputs):
                results.append(dict(command=['snapshot-integrity'], exit=1, stderr='Tests changed proposed outputs'))
            if any((sandbox / rel).exists() for rel in removed):
                results.append(dict(command=['snapshot-integrity'], exit=1, stderr='A retired file is present in the checked snapshot'))
        except (OSError, ValueError, subprocess.SubprocessError) as error:
            details = getattr(error, "stderr", None) or str(error)
            if isinstance(details, bytes):
                details = details.decode("utf8", errors="replace")
            results.append(dict(command=["verification-setup"], exit=-1, stderr=details))
        return sandbox, results

    def windows_safe_precheck(self, outputs):
        issues = []
        for rel, raw, _ in outputs:
            issues.extend(check_staged_script_windows_safe(norm_rel_path(rel), raw))
        return issues

    def precheck(self, token, agent, directory):
        """Worker-side gate: run Windows-safe script checks and the same isolated gates as verify before staging."""
        with self.mutex():
            claim = self.owner(self.load(), token, agent)
        source = Path(directory).resolve()
        if not source.is_relative_to((self.home / 'reports').resolve()):
            raise ValueError('Proposal must be isolated under reports/')
        outputs = [(norm_rel_path(p.relative_to(source).as_posix()), p.read_bytes(), digest(p)) for p in sorted(source.rglob('*')) if p.is_file()]
        retired = [norm_rel_path(r) for r in self.retirements(source)]
        if not outputs and not retired:
            raise ValueError('Empty proposal')
        both = sorted(set(retired) & {rel for rel, _, _ in outputs})
        if both:
            raise ValueError('Both a proposal output and retired: ' + ', '.join(both))
        win_issues = self.windows_safe_precheck(outputs)
        if win_issues:
            results = [dict(command=['windows-safe-precheck'], exit=1, stdout='', stderr='\n'.join(win_issues))]
            record = dict(claim=token, agent=agent, tested=now(), sandbox='', results=results, passed=False, outputs={rel: d for rel, _, d in outputs}, retired={rel: digest(self.root / rel) for rel in retired})
            atomic(self.home / 'reports' / agent / 'precheck.json', json.dumps(record, indent=2))
            return dict(passed=False, failed=[dict(command=r['command'], exit=r['exit'], output=r['stderr'][-1500:]) for r in results], outputs=record['outputs'], retired=record['retired'])
        sandbox, results = self.isolated_checks(outputs, retired)
        record = dict(claim=token, agent=agent, tested=now(), sandbox=str(sandbox), results=results, passed=all(r['exit'] == 0 for r in results), outputs={rel: d for rel, _, d in outputs}, retired={rel: digest(self.root / rel) for rel in retired})
        atomic(self.home / 'reports' / agent / 'precheck.json', json.dumps(record, indent=2))
        return dict(passed=record['passed'], failed=[dict(command=r['command'], exit=r['exit'], output=((r.get('stderr') or '') + (r.get('stdout') or ''))[-1500:]) for r in results if r['exit'] != 0], outputs=record['outputs'], retired=record['retired'])

    def retirements(self, source):
        """Files a proposal retires (rule Q027, WQ03118): a JSON list of repository-relative paths in
        retire.json beside the proposal folder (reports/RUN/retire.json for reports/RUN/proposal).
        Apply moves each into _to_delete/<same path>; nothing is ever deleted."""
        listing = Path(source).resolve().parent / 'retire.json'
        if not listing.is_file():
            return []
        try:
            paths = json.loads(listing.read_text(encoding='utf8'))
        except ValueError as error:
            raise ValueError(f'retire.json is not valid JSON: {error}')
        if not isinstance(paths, list) or not all(isinstance(p, str) and p.strip() for p in paths):
            raise ValueError('retire.json must be a JSON list of repository-relative file paths')
        retired = []
        for value in paths:
            rel = self.resource('file:' + value)[5:]
            if rel in retired:
                raise ValueError(f'retire.json names {rel} twice')
            if not (self.root / rel).is_file():
                raise ValueError(f'Retired file {rel} does not exist')
            retired.append(rel)
        return sorted(retired)

    def retire_target(self, rel):
        """_to_delete/<same path>, adding -2, -3 and so on before the extension on a name clash (Q027)."""
        base = self.root / '_to_delete' / rel
        target, number = base, 2
        while target.exists():
            target = base.with_name(f'{base.stem}-{number}{base.suffix}')
            number += 1
        return target

    def require_precheck(self, agent, claim, outputs, retired=None):
        path = self.home / 'reports' / agent / 'precheck.json'
        if not path.is_file():
            raise ValueError('Run precheck on this proposal first; stage refuses unchecked proposals')
        record = json.loads(path.read_text(encoding='utf8'))
        current = {norm_rel_path(rel): digest(proposal) for rel, proposal in outputs}
        rec_outputs = {norm_rel_path(k): v for k, v in (record.get('outputs') or {}).items()}
        rec_retired = {norm_rel_path(k): v for k, v in (record.get('retired') or {}).items()}
        cur_retired = {norm_rel_path(k): v for k, v in (retired or {}).items()}
        if record.get('claim') != claim['token'] or rec_outputs != current or rec_retired != cur_retired:
            raise ValueError('Proposal changed since precheck; rerun precheck')
        if not record.get('passed'):
            raise ValueError('Precheck failed; fix the proposal and rerun precheck. Failing proposals are never staged')

    def transition(self, state, ids, target, note, children=(), agent='planner'):
        if target not in {'Ready', 'Waiting', 'Retired', 'Split'} or not note:
            raise ValueError('Supported planner state and exact reason required')
        for ident in ids:
            task = next(t for t in state['tasks'] if t['id'] == ident)
            if task['claim'] or task['state'] in {'Done', 'Retired', 'Split'}:
                raise ValueError('Claimed or terminal task cannot be reopened')
            if target == 'Ready' and any(b['state'] == 'Pending' and ident in b['tasks'] for b in state.get('batches', [])):
                raise ValueError('Deferred verification is pending')
            if target == 'Ready' and not set(task['dependencies']) <= {t['id'] for t in state['tasks'] if t['state'] == 'Done'}:
                raise ValueError('Dependencies are not Done')
            if target == 'Split' and (not children or ident in children or not set(children) <= {t['id'] for t in state['tasks']}):
                raise ValueError('Split requires existing linked child tasks')
            task.update(state=target, updated=now())
            task.pop('hold', None)
            task['notes'].append(note)
            if target == 'Split':
                task['children'] = list(children)
            if target == 'Retired':
                if any(not c.get('released') and any(self.conflict(a, b) for a in task['resources'] for b in c['resources']) for c in state['claims']):
                    raise ValueError('BUSY: cannot retire a resource held by another task')
                # Rule Q040: a path an open task still owns is not locked by retiring a duplicate
                open_resources = [r for t in state['tasks'] if t['id'] != ident and t['state'] in {'Ready', 'Waiting', 'In progress'} for r in t['resources']]
                state.setdefault('retired_resources', []).extend(r for r in task['resources'] if not any(self.conflict(r, o) for o in open_resources))
        self.event(state, agent, ids, target.lower(), note)

    def release_retired(self, state, agent, resources, note):
        """Lift retired-resource locks (Rule Q040) on paths that an open task owns, by name and with a reason."""
        if not note or not resources:
            raise ValueError('Resources and exact reason required')
        targets = self.resolve(resources)
        current = state.get('retired_resources', [])
        owned = [r for t in state['tasks'] if t['state'] in {'Ready', 'Waiting', 'In progress'} for r in t['resources']]
        released = [r for r in current if any(self.conflict(r, t) for t in targets) and any(self.conflict(r, o) for o in owned)]
        if not released:
            raise ValueError('No retired resource matches a named path that an open task owns')
        state['retired_resources'] = [r for r in current if r not in released]
        self.event(state, agent, [], 'retired-resources-released', note, released)
        return released

    def amend(self, state, ids, note, dependencies=None, criteria=None, description=None, priority=None, resources=None, role=None, set_criteria=None, agent='planner'):
        if not note:
            raise ValueError('Exact reason required')
        known = {t['id']: t for t in state['tasks']}
        for ident in ids:
            task = known[ident]
            if task['claim'] or task['state'] != 'Ready':
                raise ValueError('Only an unclaimed Ready task is amended (Waiting may hold a staged proposal)')
            changes = []
            if dependencies is not None:
                self.check_dependencies(state, ident, dependencies)
                task['dependencies'] = list(dependencies)
                changes.append('dependencies set')
            if set_criteria:
                task['notes'].append('Criteria before amend: ' + json.dumps(task.get('criteria', [])))
                task['criteria'] = list(set_criteria)
                changes.append(f'criteria replaced ({len(set_criteria)})')
            if criteria:
                task['criteria'] = list(task.get('criteria', [])) + list(criteria)
                changes.append(f'{len(criteria)} criteria added')
            if description:
                task['description'] = description
                changes.append('description set')
            if priority is not None:
                task['priority'] = int(priority)
                changes.append(f'priority {priority}')
            if resources is not None:
                task['resources'] = self.resolve(resources)
                changes.append('resources set')
            if role:
                if role not in self.config['roles']:
                    raise ValueError('Unknown role')
                task['role'] = role
                changes.append(f'role {role}')
            if not changes:
                raise ValueError('Nothing to amend')
            self.check_role_scope(task)
            task['notes'].append(f"Amended: {note} ({'; '.join(changes)})")
            task['updated'] = now()
        self.event(state, agent, ids, 'amended', note)

    def audit(self, state):
        open_states = {'Ready', 'Waiting', 'In progress'}
        known = {t['id']: t for t in state['tasks']}
        worker_roles = {r for r, perms in self.config['roles'].items() if 'stage' in perms}
        brief = lambda t: dict(id=t['id'][:7], state=t['state'], role=t['role'], title=t['description'][:100])
        stuck, repeated = [], []
        for t in state['tasks']:
            if t['state'] in open_states:
                dead = [d[:7] for d in t['dependencies'] if known.get(d, {}).get('state') in {'Retired', 'Split'}]
                if dead:
                    stuck.append(dict(brief(t), blocked_by=dead))
                handbacks = [e for e in state['events'] if t['id'] in e.get('tasks', []) and e.get('outcome') == 'partial']
                if len(handbacks) >= 2:
                    repeated.append(dict(brief(t), handbacks=len(handbacks)))
        return dict(
            human=[brief(t) for t in state['tasks'] if t['state'] in open_states and t['role'] == 'human'],
            chat_only=[brief(t) for t in state['tasks'] if t['state'] in open_states and t['role'] not in worker_roles | {'human'}],
            dead_dependencies=stuck,
            handed_back_twice=repeated,
            on_hold=[dict(brief(t), reason=t['hold']['reason'][:200], since=t['hold']['since']) for t in state['tasks'] if t['state'] in open_states and t.get('hold')],
            categories='docs/CATEGORIES.md (one scheme; category H is the human lane, Q018)')

    def complete_tooling(self, state, ids, agent, note, session=None):
        # See ADR-074: Q029 tooling tasks require a second run and distinct session to close Done after criteria review
        if not ids or not note:
            raise ValueError('complete needs --tasks and --note')
        missing = [label for label in ('Evidence:', 'Rollback:', 'Review:') if label.lower() not in note.lower()]
        if missing:
            raise ValueError('Note must name ' + ', '.join(missing) + ' (tests and report path, rollback copy, criteria review)')
        rev_sess = resolve_session(session)
        rev_host = current_host()
        known = {t['id']: t for t in state['tasks']}
        for ident in ids:
            task = known.get(ident)
            if not task:
                raise ValueError('Unknown task')
            if task.get('type') != 'tooling':
                raise ValueError('complete is only for tooling tasks; other tasks finish through stage, verify and apply')
            if task['resources']:
                raise ValueError('A task holding resources finishes through stage, verify and apply')
            if task['state'] != 'In progress' or not task['claim']:
                raise ValueError('Task is not In progress under a claim')
            if task['owner'] == agent:
                raise ValueError('Independent review required: the run holding the claim cannot complete its own task')
            claim_rec = next(c for c in state['claims'] if c['token'] == task['claim'])
            builder_sess = claim_rec.get('session') or 'unfenced'
            if same_fenced_session(builder_sess, rev_sess):
                raise ValueError(f'Independent review required: session {rev_sess} holds the claim on {ident} and cannot complete its own task')
        any_unfenced = rev_sess == 'unfenced'
        for ident in ids:
            task = known[ident]
            claim = next(c for c in state['claims'] if c['token'] == task['claim'])
            builder = claim['agent']
            builder_sess = claim.get('session') or 'unfenced'
            if builder_sess == 'unfenced':
                any_unfenced = True
            task.update(state='Done', owner=None, claim=None, updated=now(), completed=now())
            task['completion'] = dict(kind='tooling', outputs=[], builder=builder, builder_session=builder_sess, reviewer=agent, reviewer_session=rev_sess, reviewer_host=rev_host, review=note, applied=now(), deployed=False)
            claim['tasks'] = [t for t in claim['tasks'] if t != ident]
            claim.setdefault('completed_tasks', []).append(ident)
            if not claim['tasks']:
                claim.update(released=now(), reason='Tooling tasks completed with independent review')
        ev_note = 'Tooling task closed Done with independent review; not deployed' + (' (session: unfenced)' if any_unfenced else '')
        self.event(state, agent, ids, 'completed', ev_note, [], note, session=rev_sess)

    def complete(self, state, claim, report, journal):
        record = json.loads(journal.read_text(encoding='utf8'))
        verification = json.loads((self.runtime / 'reports' / (claim['token'] + '.verification.json')).read_text(encoding='utf8'))
        for task in state['tasks']:
            if task['id'] in claim['tasks']:
                task.update(state='Done', owner=None, claim=None, updated=now(), completed=now(), rollback=str(journal))
                task['completion'] = dict(outputs=record['outputs'], review=record['review'], reviewer=claim['agent'], verification=verification, applied=now(), deployed=False)
                if str(journal) not in task['evidence']:
                    task['evidence'].append(str(journal))
        claim.update(released=now(), reason='Verified outputs applied')
        for batch in state.get('batches', []):
            if batch['owner'] in claim['tasks']:
                batch.update(state='Verified', evidence=str(journal))
        self.event(state, claim['agent'], claim['tasks'], 'completed', 'Verified outputs applied; not deployed', claim['resources'], str(journal))

    def apply(self, state, token, agent, proposal, review, session=None):
        if self.config['mode'] != 'apply-verified':
            raise ValueError('Source application is disabled: proposal-only configuration')
        claim, report = self.proposal(state, token, agent, proposal)
        if 'apply' not in self.config['roles'][claim['role']] or agent == report['agent'] or not review:
            raise ValueError('Independent integrator and explicit criteria review required')
        stager_sess = self._proposal_stager_session(state, proposal, report)
        int_sess = self._effective_claim_session(claim, session)
        if same_fenced_session(stager_sess, int_sess):
            raise ValueError(f'Independent integrator required: session {int_sess} staged this proposal and cannot apply it')
        claim['session'] = int_sess
        verification = json.loads((self.runtime / 'reports' / (token + '.verification.json')).read_text(encoding='utf8'))
        ver_outputs = norm_manifest_items(verification.get('outputs', []))
        ver_shared = {norm_rel_path(k): v for k, v in (verification.get('shared') or {}).items()}
        rep_shared = {norm_rel_path(k): v for k, v in (report.get('shared') or {}).items()}
        if not verification['passed'] or ver_outputs != report['outputs'] or ver_shared != rep_shared or verification['proposal'] != proposal:
            raise ValueError('Current proposal has not passed verification')
        self.busy_with(state, ['_apply', '_shared'], ignore=token)
        directory = self.runtime / 'reports' / token / 'apply'
        journal = directory / 'journal.json'
        if journal.exists():
            raise ValueError('Interrupted apply exists; use recover-apply')
        for item in report['outputs']:
            if item['baseline'] is not None:
                atomic(directory / 'baseline' / item['path'], (self.root / item['path']).read_bytes())
        record = dict(claim=token, proposal=proposal, session=int_sess, host=claim.get('host') or current_host(), tasks=claim['tasks'], outputs=report['outputs'], review=review, state='Applying', applied=[])
        atomic(journal, json.dumps(record, indent=2))
        for item in report['outputs']:
            if item.get('retire'):
                # See ADR-074: rule Q027 moves retired files to _to_delete instead of deleting
                target = self.retire_target(item['path'])
                record.setdefault('retired', {})[item['path']] = target.relative_to(self.root).as_posix()
                atomic(journal, json.dumps(record, indent=2))
                target.parent.mkdir(parents=True, exist_ok=True)
                os.replace(self.root / item['path'], target)
            else:
                atomic(self.root / item['path'], (self.runtime / 'reports' / proposal / 'proposal' / item['path']).read_bytes())
            record['applied'].append(item['path'])
            atomic(journal, json.dumps(record, indent=2))
        record.update(state='Applied', completed=now())
        atomic(journal, json.dumps(record, indent=2))
        self.complete(state, claim, report, journal)
        state['events'][-1]['session'] = int_sess
        if 'unfenced' in {stager_sess, int_sess}:
            state['events'][-1]['changed'] = 'Verified outputs applied; not deployed (session: unfenced)'
        return record

    def recover_apply(self, state, token, agent):
        # See ADR-074: block recovered owners from calling operations requiring the current token
        previous = next((c for c in state['claims'] if c['token'] == token and c['agent'] == agent), None)
        if previous and previous.get('reason') == 'Verified outputs applied' and all(t['state'] == 'Done' for t in state['tasks'] if t['id'] in previous['tasks']):
            return {'state': 'Already finalized', 'tasks': previous['tasks']}
        claim = self.owner(state, token, agent)
        journal = self.runtime / 'reports' / token / 'apply/journal.json'
        record = json.loads(journal.read_text(encoding='utf8'))
        for item in record['outputs']:
            self.resource('file:' + item['path'])
            if digest(self.root / item['path']) != item['proposed']:
                raise ValueError('Apply incomplete; rollback under current ownership before retrying')
        self.complete(state, claim, record, journal)
        record['state'] = 'Applied'
        atomic(journal, json.dumps(record, indent=2))
        return record

    def rollback(self, state, token, agent, applied_token):
        claim = self.owner(state, token, agent)
        if self.config['mode'] != 'apply-verified' or 'apply' not in self.config['roles'][claim['role']]:
            raise ValueError('Rollback needs authorized integrator')
        if any(not c.get('released') and c['token'] != token and any(self.conflict(r, owned) for r in ['_apply', '_shared'] for owned in c['resources']) for c in state['claims']):
            raise ValueError('BUSY: integration/shared source window')
        if not any(c['token'] == applied_token for c in state['claims']):
            raise ValueError('Unknown apply record')
        journal = self.runtime / 'reports' / applied_token / 'apply/journal.json'
        record = json.loads(journal.read_text(encoding='utf8'))
        for item in record['outputs']:
            resource = self.resource('file:' + item['path'])
            if not any(self.conflict(resource, r) for r in claim['resources'] if not r.startswith('_')):
                raise ValueError('Rollback output is not owned')
            if digest(self.root / item['path']) not in {item['proposed'], item['baseline']}:
                raise ValueError('Output changed since apply; cannot overwrite')
            if item['baseline'] is not None and digest(journal.parent / 'baseline' / item['path']) != item['baseline']:
                raise ValueError('Rollback backup is corrupt')
        for item in record['outputs']:
            target = self.root / item['path']
            moved = self.root / record['retired'][item['path']] if item.get('retire') and record.get('retired', {}).get(item['path']) else None
            if moved is not None and digest(target) is None and digest(moved) == item['baseline']:
                # WQ03118: a retired file goes back from _to_delete, so no second copy is left behind
                target.parent.mkdir(parents=True, exist_ok=True)
                os.replace(moved, target)
            elif item['baseline'] is None:
                target.unlink(missing_ok=True)
            else:
                backup = journal.parent / 'baseline' / item['path']
                if digest(backup) != item['baseline']:
                    raise ValueError('Rollback backup is corrupt')
                atomic(target, backup.read_bytes())
        record['state'] = 'Rolled back'
        atomic(journal, json.dumps(record, indent=2))
        self.release(state, token, agent, 'Rolled back outputs; original Done records retained; follow-up required', waiting=True)
        return record

    def git_check(self):
        prefix = self.home.relative_to(self.root).as_posix() + '/'
        tracked = subprocess.run(['git', 'ls-files', '-z'], cwd=self.root, check=True, capture_output=True).stdout.decode().split('\0')
        forbidden = [p for p in tracked if p.startswith(prefix) and any(part.startswith('.write-') or part in {'.runtime', '.mutex', 'locks', 'done', 'batch', 'retired-register'} for part in p[len(prefix):].split('/'))]
        if forbidden:
            raise ValueError('Local ownership artifacts are staged/tracked: ' + ', '.join(forbidden))
        catalog = subprocess.run(['git', 'show', ':' + prefix + 'QUEUE.md'], cwd=self.root, capture_output=True, text=True, encoding='utf8')
        if catalog.returncode == 0:
            state = json.loads(catalog.stdout.split(MARK, 1)[1].removeprefix('```json\n').rsplit('\n```', 1)[0])
            if state['claims'] or any(t['owner'] or t['claim'] or t['state'] == 'In progress' for t in state['tasks']):
                raise ValueError('Staged catalog contains active ownership')
        return dict(safe=True, branch=self.branch)

    def validate(self, state):
        tasks = {t['id']: t for t in state['tasks']}
        if len({c['token'] for c in state['claims']}) != len(state['claims']):
            raise ValueError('Duplicate claim tokens')
        active = [c for c in state['claims'] if not c.get('released')]
        if state['next_id'] <= max([int(t[2:].split('-')[0]) for t in tasks] or [0]):
            raise ValueError('ID allocator regressed')
        for index, claim in enumerate(active):
            for ident in claim['tasks']:
                if tasks[ident]['claim'] != claim['token'] or tasks[ident]['owner'] != claim['agent'] or tasks[ident]['state'] != 'In progress':
                    raise ValueError('Ownership mismatch')
            for other in active[index + 1:]:
                if any(self.conflict(a, b) for a in claim['resources'] for b in other['resources']):
                    raise ValueError('Conflicting active claims')
        for task in tasks.values():
            self.resolve(task['resources'])
            if task['state'] not in {'Done', 'Retired', 'Split'}:
                self.check_role_scope(task)
            if task['state'] == 'In progress' and not any(c['token'] == task['claim'] for c in active):
                raise ValueError('Missing active claim')
            if not set(task['dependencies']) <= tasks.keys():
                raise ValueError('Missing dependency')
            completion = task.get('completion') or {}
            if task['state'] == 'Done' and completion.get('kind') == 'tooling':
                if task.get('type') != 'tooling' or task['resources'] or not completion.get('review') or not completion.get('reviewer') or completion.get('reviewer') == completion.get('builder') or same_fenced_session(completion.get('builder_session'), completion.get('reviewer_session')):
                    raise ValueError('Tooling Done lacks an independent review')
            elif task['state'] == 'Done' and (not completion.get('verification', {}).get('passed') or not completion.get('review')):
                raise ValueError('Done lacks verified output evidence and independent review')
        return dict(valid=True, tasks=len(tasks), active_claims=len(active))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--queue', default=str(HERE))
    parser.add_argument('command', choices=['init', 'status', 'resolve', 'add', 'claim', 'heartbeat', 'held', 'release', 'housekeep', 'break-stale', 'precheck', 'preflight', 'stage', 'validate', 'repair', 'verify', 'apply', 'recover-apply', 'rollback', 'transition', 'amend', 'defer', 'git-check', 'qdb-import', 'complete', 'audit', 'export', 'rule', 'release-retired', 'next'])
    parser.add_argument('items', nargs='*')
    parser.add_argument('--agent', default=None)
    parser.add_argument('--role', default=None)
    parser.add_argument('--claim')
    parser.add_argument('--tasks', nargs='+')
    parser.add_argument('--note')
    parser.add_argument('--abandoned')
    parser.add_argument('--proposal')
    parser.add_argument('--state')
    parser.add_argument('--children', nargs='*', default=[])
    parser.add_argument('--batch')
    parser.add_argument('--json', action='store_true')
    parser.add_argument('--dependencies', nargs='*', default=None)
    parser.add_argument('--criteria', nargs='*', default=None)
    parser.add_argument('--description')
    parser.add_argument('--priority', type=int)
    parser.add_argument('--resources', nargs='*', default=None)
    parser.add_argument('--set-role', dest='set_role')
    parser.add_argument('--set-criteria', dest='set_criteria', nargs='*', default=None)
    parser.add_argument('--rule-id', dest='rule_id')
    parser.add_argument('--text')
    parser.add_argument('--source')
    parser.add_argument('--supersedes', nargs='*', default=None)
    parser.add_argument('--partly-supersedes', dest='partly', nargs='*', default=None)
    parser.add_argument('--check', action='store_true')
    parser.add_argument('--status')
    parser.add_argument('--session', default=None)
    parser.add_argument('--only', action='extend', nargs='+', default=None)
    parser.add_argument('--drop', action='extend', nargs='+', default=None)
    parser.add_argument('--add-paths', dest='add_paths', action='extend', nargs='+', default=None)
    parser.add_argument('--wait-on', dest='wait_on', nargs='+', default=None)
    parser.add_argument('--rebuild', action='store_true', default=False)
    parser.add_argument('--limit', type=int, default=3)
    parser.add_argument('--browser', action='store_true', default=False)
    parser.add_argument('--no-browser', dest='no_browser', action='store_true', default=False)
    args = parser.parse_args()
    if args.agent is None:
        if args.command in {'add', 'amend', 'transition', 'release-retired'}:
            print(f'--agent RUN is required for {args.command} (WQ03113): name the run that makes this change', file=sys.stderr)
            return 1
        args.agent = 'operator'
    roles = [r for r in (args.role or 'frontend').split(',') if r]
    args.role = args.role or 'frontend'
    queue = Queue(args.queue)
    queue.mutex_wait = float(queue.config.get('mutex_wait_seconds', 60))
    if args.command == 'verify':
        result = queue.verify(args.claim, args.agent, args.proposal, session=args.session)
        print(json.dumps(result, indent=2))
        return 0 if result['passed'] else 1
    if args.command == 'export':
        command = [sys.executable, '-X', 'utf8', str(HERE / 'tools' / 'monitor_refresh.py')] + (['--out', args.items[0]] if args.items else [])
        return subprocess.run(command).returncode
    if args.command == 'precheck':
        result = queue.precheck(args.claim, args.agent, args.items[0])
        print(json.dumps(result, indent=2))
        return 0 if result['passed'] else 1
    if args.command == 'preflight':
        pf_state = queue.load() if args.tasks else None
        bflag = False if args.no_browser else (True if args.browser else None)
        result = queue.preflight(state=pf_state, ids=args.tasks, role=args.role, check_browser=bflag)
        print(json.dumps(result, indent=2))
        return 0 if result['ok'] else 1
    with queue.mutex():
        if args.command == 'init':
            if (queue.home / 'QUEUE.md').exists():
                raise ValueError('Already initialized')
            queue.save(dict(next_id=1, tasks=[], claims=[], events=[]))
            return
        if args.command == 'qdb-import':
            # See ADR-074: dispatch qdb-import before generic load to allow mismatched-store recovery
            print(json.dumps(queue.qdb_import(args.state), indent=2))
            return
        state = queue.load()
        result = None
        full = {t['id'].split('-')[0]: t['id'] for t in state['tasks']}  # WQ00001 may stand for the full id
        for name in ('tasks', 'wait_on', 'only', 'drop', 'dependencies', 'children'):
            if getattr(args, name, None):
                setattr(args, name, [full.get(i, i) for i in getattr(args, name)])
        if args.command == 'status':
            result = dict(refreshed=now(), branch=queue.branch, runtime=str(queue.runtime), counts={s: sum(t['state'] == s for t in state['tasks']) for s in sorted(STATES)}, priorities={str(p): sum(t['priority'] == p for t in state['tasks']) for p in sorted({t['priority'] for t in state['tasks']})}, tasks=state['tasks'], active_claims=[dict(c, stale=time.time() - c['heartbeat'] > queue.config['stale_seconds']) for c in state['claims'] if not c.get('released')], recent=state['events'][-10:], batches=state.get('batches', []))
        elif args.command == 'resolve':
            result = queue.resolve(args.items)
        elif args.command == 'next':
            result = queue.next_work(state, roles, session=args.session, limit=args.limit)
        elif args.command == 'audit':
            result = queue.audit(state)
        elif args.command == 'git-check':
            result = queue.git_check()
        elif args.command == 'add':
            result = queue.add(state, json.loads(Path(args.items[0]).read_text(encoding='utf8')), args.agent)
        elif args.command == 'claim':
            if args.add_paths is not None:
                result = queue.widen_claim(state, args.agent, args.claim, args.add_paths, ids=args.tasks, session=args.session)
            else:
                queue.housekeep(state, args.agent)
                result = queue.claim(state, args.agent, args.tasks, args.role, session=args.session)
        elif args.command == 'heartbeat':
            queue.owner(state, args.claim, args.agent)['heartbeat'] = time.time()
        elif args.command == 'held':
            result = [c for c in state['claims'] if c['agent'] == args.agent and not c.get('released')]
        elif args.command == 'release':
            if not args.note:
                raise ValueError('Exact remainder required in --note')
            result = queue.release(state, args.claim, args.agent, args.note, tasks=args.tasks, blockers=args.wait_on, rebuild=args.rebuild)
        elif args.command == 'stage':
            result = queue.stage(state, args.claim, args.agent, args.items[0], session=args.session, only=args.only, drop=args.drop, note=args.note, blockers=args.wait_on)
        elif args.command == 'apply':
            queue.housekeep(state, args.agent, keep=args.claim)
            result = queue.apply(state, args.claim, args.agent, args.proposal, args.note, session=args.session)
        elif args.command == 'recover-apply':
            result = queue.recover_apply(state, args.claim, args.agent)
        elif args.command == 'rollback':
            result = queue.rollback(state, args.claim, args.agent, args.proposal)
        elif args.command == 'transition':
            queue.transition(state, args.tasks, args.state, args.note, args.children, args.agent)
        elif args.command == 'amend':
            queue.amend(state, args.tasks, args.note, args.dependencies, args.criteria, args.description, args.priority, args.resources, args.set_role, args.set_criteria, args.agent)
        elif args.command == 'release-retired':
            result = queue.release_retired(state, args.agent, args.resources or args.items, args.note)
        elif args.command == 'complete':
            queue.complete_tooling(state, args.tasks, args.agent, args.note, session=args.session)
        elif args.command == 'rule' and args.check:
            result = queue.rule_check(state)
            print(json.dumps(result, indent=2))
            return 0 if result['in_sync'] else 1
        elif args.command == 'rule' and args.status:
            result = queue.rule_status(state, args.agent, args.rule_id, args.status, args.note)
        elif args.command == 'rule':
            result = queue.rule(state, args.agent, args.rule_id, args.text, args.source, args.supersedes, args.partly)
        elif args.command == 'defer':
            owner = next(t for t in state['tasks'] if t['id'] == args.batch)
            if owner['type'] != 'verification' or owner['state'] in {'Done', 'Retired', 'Split'}:
                raise ValueError('A pending verification task must own the batch')
            queue.transition(state, args.tasks, 'Waiting', args.note, (), args.agent)
            state.setdefault('batches', []).append(dict(id=uuid.uuid4().hex, owner=args.batch, tasks=args.tasks, state='Pending', reason=args.note))
        elif args.command == 'housekeep':
            result = queue.housekeep(state, args.agent)
        elif args.command == 'break-stale':
            for claim in state['claims']:
                if not claim.get('released') and claim['agent'] == args.abandoned and time.time() - claim['heartbeat'] > queue.config['stale_seconds']:
                    queue.release(state, claim['token'], claim['agent'], f'Recovered by {args.agent}; operator attested abandoned run; inspect staged outputs')
        elif args.command in {'validate', 'repair'}:
            result = queue.validate(state)
        queue.validate(state)
        if args.command not in {'status', 'resolve', 'held', 'validate', 'git-check', 'audit', 'next'} and not (args.command == 'housekeep' and not result['released']):
            queue.save(state, full_views=args.command == 'repair')
        print(json.dumps(result, indent=2))


if __name__ == '__main__':
    try:
        sys.exit(main() or 0)
    except (ValueError, KeyError, IndexError, StopIteration, OSError) as error:
        print(str(error), file=sys.stderr)
        sys.exit(1)
