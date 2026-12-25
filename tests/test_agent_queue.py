import concurrent.futures
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import time

import pytest

SCRIPT = Path(__file__).resolve().parents[1] / 'plan/agent-queue/tools/queue.py'
spec = importlib.util.spec_from_file_location('agent_queue', SCRIPT)
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


@pytest.fixture(params=['shadow', 'authoritative'])
def queue(tmp_path, request, monkeypatch):
    home_dir = tmp_path / 'non-rcw-home'
    home_dir.mkdir(exist_ok=True)
    monkeypatch.setenv('HOME', str(home_dir))
    root = tmp_path / 'project'
    home = root / 'queue'
    home.mkdir(parents=True)
    (root / 'src').mkdir()
    (root / 'reference').mkdir()
    for name in ['a', 'b', 'shared']:
        (root / 'src' / name).write_text('original', encoding='utf8')
    config = dict(project_root='..', timezone='Australia/Sydney', stale_seconds=1,
                  writable=['src'], read_only=['reference'], forbidden=['.git'],
                  roles={'frontend': ['stage', 'verify'], 'integrator': ['verify', 'apply']}, shared_sources=['src/shared'],
                  mode='proposal-only', verification_inputs=['src'], verification_commands=[['{python}', '-c', 'from pathlib import Path; assert Path("src/a").read_text()=="proposal"']],
                  build_units={'both': ['file:src/a', 'file:src/b']})
    (home / 'config.json').write_text(json.dumps(config), encoding='utf8')
    (home / 'GOVERNANCE.md').write_text('# Rules\n', encoding='utf8')
    queue = module.Queue(home)
    if request.param == 'authoritative':
        # See ADR-055: parametrize every queue test across both shadow and authoritative qdb modes
        (home / 'qdb').mkdir()
        (home / 'qdb/queue-db.json').write_text(json.dumps(dict(mode='authoritative', branch=queue.branch)), encoding='utf8')
    queue.save(dict(next_id=1, tasks=[], claims=[], events=[]))
    return queue


def task(origin, resource='file:src/a'):
    return dict(origin=origin, description='Repair one deviation', criteria=['Verify it'], resources=[resource])


def change(queue, operation, *args):
    with queue.mutex():
        state = queue.load()
        result = getattr(queue, operation)(state, *args)
        queue.validate(state)
        queue.save(state)
        return result


def checked_stage(queue, token, agent, directory):
    assert queue.precheck(token, agent, directory)['passed']
    return change(queue, 'stage', token, agent, directory)


def test_stage_refuses_unchecked_failing_and_changed_proposals(queue):
    ids = change(queue, 'add', [task('a')])
    claim = change(queue, 'claim', 'worker', ids, 'frontend')
    proposal = queue.home / 'reports/run/proposal/src'
    proposal.mkdir(parents=True)
    (proposal / 'a').write_text('proposal', encoding='utf8')
    with pytest.raises(ValueError, match='Run precheck'):
        change(queue, 'stage', claim['token'], 'worker', str(proposal.parent))
    (proposal / 'a').write_text('wrong', encoding='utf8')
    assert not queue.precheck(claim['token'], 'worker', str(proposal.parent))['passed']
    with pytest.raises(ValueError, match='Precheck failed'):
        change(queue, 'stage', claim['token'], 'worker', str(proposal.parent))
    (proposal / 'a').write_text('proposal', encoding='utf8')
    with pytest.raises(ValueError, match='changed since precheck'):
        change(queue, 'stage', claim['token'], 'worker', str(proposal.parent))
    assert queue.load()['tasks'][0]['state'] == 'In progress'
    checked_stage(queue, claim['token'], 'worker', str(proposal.parent))
    assert queue.load()['tasks'][0]['state'] == 'Waiting'


def test_claim_conflicts_and_independent_files(queue):
    ids = change(queue, 'add', [task('a'), task('b', 'file:src/b'), task('again')])
    first = change(queue, 'claim', 'one', [ids[0]], 'frontend')
    with pytest.raises(ValueError):
        change(queue, 'claim', 'two', [ids[0]], 'frontend')
    with pytest.raises(ValueError, match='BUSY'):
        change(queue, 'claim', 'two', [ids[2]], 'frontend')
    second = change(queue, 'claim', 'two', [ids[1]], 'frontend')
    assert first['token'] != second['token']
    assert queue.validate(queue.load())['active_claims'] == 2


@pytest.mark.parametrize('a,b,conflict', [
    ('folder:src', 'file:src/a', True), ('file:src/a', 'folder:src', True),
    ('file:src/a', 'file:src/b', False), ('folder:src/a', 'folder:src/ab', False),
    ('_folder', 'file:src/a', True), ('_apply', '_apply', True),
    ('_shared', '_shared', True), ('_shared', 'file:src/a', False),
    ('_apply', '_shared', False), ('_folder', '_apply', True),
])
def test_conflict_matrix(queue, a, b, conflict):
    assert queue.conflict(a, b) is conflict
    assert queue.conflict(b, a) is conflict


def test_multi_resource_claim_is_all_or_nothing(queue):
    ids = change(queue, 'add', [task('held', 'file:src/b'), task('multi', 'both')])
    change(queue, 'claim', 'one', [ids[0]], 'frontend')
    before = queue.load()
    with pytest.raises(ValueError, match='BUSY'):
        change(queue, 'claim', 'two', [ids[1]], 'frontend')
    assert queue.load() == before


def test_non_owner_and_recovered_tokens_are_rejected(queue):
    ids = change(queue, 'add', [task('a')])
    claim = change(queue, 'claim', 'owner', ids, 'frontend')
    for method, tail in [('release', ('remainder',)), ('stage', (str(queue.home / 'reports'),))]:
        with pytest.raises(ValueError, match='Not current owner'):
            change(queue, method, claim['token'], 'intruder', *tail)
    with queue.mutex():
        state = queue.load()
        state['claims'][0]['heartbeat'] = time.time() - 10
        queue.save(state)
    subprocess.run([sys.executable, str(SCRIPT), '--queue', str(queue.home), 'break-stale', '--agent', 'operator', '--abandoned', 'owner'], check=True, capture_output=True)
    with pytest.raises(ValueError, match='Not current owner'):
        queue.owner(queue.load(), claim['token'], 'owner')
    assert queue.load()['tasks'][0]['state'] == 'Ready'
    new = change(queue, 'claim', 'new', ids, 'frontend')
    assert new['token'] != claim['token']


def test_live_claim_is_not_recovered_merely_on_operator_request(queue):
    config = json.loads((queue.home / 'config.json').read_text(encoding='utf8'))
    config['stale_seconds'] = 60  # the fixture's 1 s is shorter than a process start on a busy laptop
    (queue.home / 'config.json').write_text(json.dumps(config), encoding='utf8')
    ids = change(queue, 'add', [task('a')])
    change(queue, 'claim', 'live', ids, 'frontend')
    subprocess.run([sys.executable, str(SCRIPT), '--queue', str(queue.home), 'break-stale', '--abandoned', 'live'], check=True, capture_output=True)
    assert queue.load()['tasks'][0]['state'] == 'In progress'


@pytest.mark.parametrize('path', ['file:../escape', 'file:reference/book', 'file:.git/config', 'folder:reference', 'file:src-other/nope'])
def test_boundaries(queue, path):
    with pytest.raises(ValueError):
        queue.resource(path)


def test_shared_version_and_baseline_changes_invalidate_proposal(queue):
    ids = change(queue, 'add', [task('a')])
    claim = change(queue, 'claim', 'worker', ids, 'frontend')
    proposal = queue.home / 'reports/run/proposal/src'
    proposal.mkdir(parents=True)
    (proposal / 'a').write_text('proposed', encoding='utf8')
    (queue.root / 'src/shared').write_text('changed', encoding='utf8')
    with pytest.raises(ValueError, match='Shared source changed'):
        change(queue, 'stage', claim['token'], 'worker', str(proposal.parent))
    assert (proposal / 'a').read_text() == 'proposed'
    assert queue.load()['tasks'][0]['state'] == 'In progress'
    (queue.root / 'src/shared').write_text('original', encoding='utf8')
    (queue.root / 'src/a').write_text('changed', encoding='utf8')
    with pytest.raises(ValueError, match='Baseline changed'):
        change(queue, 'stage', claim['token'], 'worker', str(proposal.parent))


def test_staging_preserves_source_and_records_waiting(queue):
    ids = change(queue, 'add', [task('a')])
    claim = change(queue, 'claim', 'worker', ids, 'frontend')
    proposal = queue.home / 'reports/run/proposal/src'
    proposal.mkdir(parents=True)
    (proposal / 'a').write_text('proposal', encoding='utf8')
    report = checked_stage(queue, claim['token'], 'worker', str(proposal.parent))
    assert report['verification'] == 'Pending; not applied'
    assert (queue.root / 'src/a').read_text() == 'original'
    assert queue.load()['tasks'][0]['state'] == 'Waiting'
    assert not list((queue.runtime / 'done').iterdir())


def test_interrupted_views_are_recoverable(queue, monkeypatch):
    ids = change(queue, 'add', [task('a')])
    with monkeypatch.context() as patch:
        patch.setattr(queue, 'views', lambda state: (_ for _ in ()).throw(OSError('interrupted view write')))
        with pytest.raises(OSError):
            change(queue, 'claim', 'worker', ids, 'frontend')
    state = queue.load()
    assert state['tasks'][0]['state'] == 'In progress'
    queue.views(state)
    assert len(list((queue.runtime / 'locks').glob('*.claim'))) == 1
    assert queue.validate(state)['valid']


def test_concurrent_allocations_preserve_every_task(queue):
    def add(index):
        path = queue.home / f'input-{index}.json'
        path.write_text(json.dumps([task(f'unique-{index}')]), encoding='utf8')
        for _ in range(100):
            result = subprocess.run([sys.executable, str(SCRIPT), '--queue', str(queue.home), 'add', str(path), '--agent', 'adder'], capture_output=True, text=True)
            if result.returncode == 0:
                return
            assert 'BUSY' in result.stderr
            time.sleep(0.01)
        pytest.fail('Queue stayed busy')
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
        list(pool.map(add, range(8)))
    state = queue.load()
    assert len(state['tasks']) == len({t['id'] for t in state['tasks']}) == 8
    assert len(state['events']) == 8


def test_import_idempotent_and_corruption_detected(queue):
    assert len(change(queue, 'add', [task('same')])) == 1
    assert change(queue, 'add', [task('same')]) == []
    state = queue.load()
    state['tasks'].append(state['tasks'][0])
    (queue.runtime / 'state.json').write_text(json.dumps(state), encoding='utf8')
    with pytest.raises(ValueError, match='duplicate IDs' if not queue.authoritative() else 'outside the queue database'):
        queue.load()


def test_two_processes_cannot_claim_the_same_task(queue):
    ids = change(queue, 'add', [task('contended')])
    def claim(agent):
        return subprocess.run([sys.executable, str(SCRIPT), '--queue', str(queue.home), 'claim', '--agent', agent, '--tasks', ids[0]], capture_output=True)
    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(claim, ['worker-one', 'worker-two']))
    assert sorted(r.returncode for r in results) == [0, 1]
    assert queue.validate(queue.load())['active_claims'] == 1


def test_status_totals_and_ownership_are_separate(queue):
    ids = change(queue, 'add', [task('one'), task('two', 'file:src/b')])
    change(queue, 'claim', 'worker', ids[:1], 'frontend')
    result = subprocess.run([sys.executable, str(SCRIPT), '--queue', str(queue.home), 'status', '--json'], check=True, capture_output=True, text=True)
    status = json.loads(result.stdout)
    assert sum(status['counts'].values()) == 2
    assert status['counts']['Ready'] == status['counts']['In progress'] == 1
    assert len(status['active_claims']) == 1


def staged(queue):
    ids = change(queue, 'add', [task('proposal')])
    worker = change(queue, 'claim', 'builder', ids, 'frontend')
    proposal = queue.home / 'reports/run/proposal/src'
    proposal.mkdir(parents=True)
    (proposal / 'a').write_text('proposal', encoding='utf8')
    checked_stage(queue, worker['token'], 'builder', str(proposal.parent))
    integrator = change(queue, 'claim', 'reviewer', ids, 'integrator')
    return ids, worker, integrator


def test_verification_tests_staged_outputs_and_apply_requires_authorization(queue):
    ids, worker, integrator = staged(queue)
    result = queue.verify(integrator['token'], 'reviewer', worker['token'])
    assert result['passed']
    assert (queue.root / 'src/a').read_text() == 'original'
    with pytest.raises(ValueError, match='disabled'):
        change(queue, 'apply', integrator['token'], 'reviewer', worker['token'], 'Reviewed all criteria')
    queue.config['mode'] = 'apply-verified'
    change(queue, 'apply', integrator['token'], 'reviewer', worker['token'], 'Reviewed all criteria')
    assert (queue.root / 'src/a').read_text() == 'proposal'
    state = queue.load()
    assert state['tasks'][0]['state'] == 'Done'
    assert (queue.runtime / 'done' / (ids[0] + '.json')).exists()
    with pytest.raises(ValueError, match='terminal'):
        change(queue, 'transition', ids, 'Ready', 'Reopen')


def test_failed_verification_retains_proposal_and_exact_evidence(queue):
    ids, worker, integrator = staged(queue)
    queue.config['verification_commands'] = [['{python}', '-c', 'raise SystemExit(3)']]
    result = queue.verify(integrator['token'], 'reviewer', worker['token'])
    assert not result['passed']
    assert result['results'][0]['exit'] == 3
    assert queue.load()['tasks'][0]['state'] == 'Waiting'
    assert (queue.runtime / 'reports' / worker['token'] / 'proposal/src/a').read_text() == 'proposal'


def test_shared_source_change_after_verification_prevents_apply(queue):
    ids, worker, integrator = staged(queue)
    assert queue.verify(integrator['token'], 'reviewer', worker['token'])['passed']
    queue.config['mode'] = 'apply-verified'
    (queue.root / 'src/shared').write_text('changed', encoding='utf8')
    with pytest.raises(ValueError, match='Shared source changed'):
        change(queue, 'apply', integrator['token'], 'reviewer', worker['token'], 'Reviewed')


def test_interrupted_finalization_resumes_idempotently(queue, monkeypatch):
    ids, worker, integrator = staged(queue)
    queue.verify(integrator['token'], 'reviewer', worker['token'])
    queue.config['mode'] = 'apply-verified'
    with monkeypatch.context() as patch:
        patch.setattr(queue, 'complete', lambda *args: (_ for _ in ()).throw(OSError('interrupted finalization')))
        with pytest.raises(OSError):
            change(queue, 'apply', integrator['token'], 'reviewer', worker['token'], 'Reviewed')
    assert (queue.root / 'src/a').read_text() == 'proposal'
    assert queue.load()['tasks'][0]['state'] == 'In progress'
    change(queue, 'recover_apply', integrator['token'], 'reviewer')
    assert change(queue, 'recover_apply', integrator['token'], 'reviewer')['state'] == 'Already finalized'
    assert sum(e['outcome'] == 'completed' for e in queue.load()['events']) == 1


def test_rollback_needs_current_ownership_and_keeps_terminal_history(queue):
    ids, worker, integrator = staged(queue)
    queue.verify(integrator['token'], 'reviewer', worker['token'])
    queue.config['mode'] = 'apply-verified'
    change(queue, 'apply', integrator['token'], 'reviewer', worker['token'], 'Reviewed')
    followup = change(queue, 'add', [task('rollback-follow-up')])
    owner = change(queue, 'claim', 'reviewer-rollback', followup, 'integrator')
    with pytest.raises(ValueError, match='Not current owner'):
        change(queue, 'rollback', owner['token'], 'intruder', integrator['token'])
    change(queue, 'rollback', owner['token'], 'reviewer-rollback', integrator['token'])
    assert (queue.root / 'src/a').read_text() == 'original'
    assert queue.load()['tasks'][0]['state'] == 'Done'
    assert queue.load()['tasks'][1]['state'] == 'Waiting'


def test_folder_snapshots_support_existing_and_new_outputs(queue):
    ids = change(queue, 'add', [task('folder', 'folder:src')])
    claim = change(queue, 'claim', 'builder', ids, 'frontend')
    proposal = queue.home / 'reports/folder/proposal/src'
    proposal.mkdir(parents=True)
    (proposal / 'new').write_text('new output', encoding='utf8')
    (proposal / 'a').write_text('proposal', encoding='utf8')
    report = checked_stage(queue, claim['token'], 'builder', str(proposal.parent))
    assert next(o for o in report['outputs'] if o['path'] == 'src/new')['baseline'] is None


def test_retired_resources_and_invalid_splits_are_blocked(queue):
    ids = change(queue, 'add', [task('retire')])
    change(queue, 'transition', ids, 'Retired', 'Replaced by another module')
    new = change(queue, 'add', [task('new')])
    with pytest.raises(ValueError, match='Retired resource'):
        change(queue, 'claim', 'worker', new, 'frontend')
    with pytest.raises(ValueError, match='Split requires'):
        change(queue, 'transition', new, 'Split', 'Too large')


def test_retiring_a_duplicate_leaves_paths_an_open_task_owns_claimable(queue):
    # Rule Q040: a duplicate's paths stay open when its replacement still owns them
    duplicate, replacement = change(queue, 'add', [task('duplicate'), task('replacement')])
    change(queue, 'transition', [duplicate], 'Retired', 'Duplicate of the replacement', (), 'planner-test')
    assert queue.load().get('retired_resources', []) == []
    assert change(queue, 'claim', 'worker', [replacement], 'frontend')['token']


def test_release_retired_lifts_a_lock_by_name_and_logs_the_run(queue):
    old = change(queue, 'add', [task('old')])
    change(queue, 'transition', old, 'Retired', 'Replaced by another module')
    new = change(queue, 'add', [task('new')])
    with pytest.raises(ValueError, match='Retired resource'):
        change(queue, 'claim', 'worker', new, 'frontend')
    result = cli(queue, 'release-retired', '--agent', 'operator-test', '--resources', 'file:src/a', '--note', 'Open task owns src/a')
    assert result.returncode == 0, result.stderr
    state = queue.load()
    assert state.get('retired_resources') == [] and state['events'][-1]['run'] == 'operator-test'
    assert state['events'][-1]['outcome'] == 'retired-resources-released'
    assert cli(queue, 'release-retired', '--agent', 'operator-test', '--resources', 'file:src/a', '--note', 'again').returncode == 1
    orphan = change(queue, 'add', [task('orphan', 'file:src/b')])
    change(queue, 'transition', orphan, 'Retired', 'No open task owns src/b')
    assert cli(queue, 'release-retired', '--agent', 'operator-test', '--resources', 'folder:src', '--note', 'too wide').returncode == 1
    assert queue.load()['retired_resources'] == ['file:src/b']
    assert 'retired-resources-released' in (queue.home / 'QUEUE.md').read_text(encoding='utf8')
    assert change(queue, 'claim', 'worker', new, 'frontend')['token']


def test_add_amend_and_transition_record_the_calling_run(queue):
    path = queue.home / 'records.json'
    path.write_text(json.dumps([task('traced')]), encoding='utf8')
    for args in [('add', str(path)), ('amend', '--tasks', 'x', '--note', 'n'), ('transition', '--tasks', 'x', '--state', 'Retired', '--note', 'n')]:
        result = cli(queue, *args)
        assert result.returncode == 1 and '--agent' in result.stderr
    assert cli(queue, 'add', str(path), '--agent', 'run-add').returncode == 0
    ident = queue.load()['tasks'][0]['id']
    assert queue.load()['events'][-1]['run'] == 'run-add'
    assert cli(queue, 'amend', '--agent', 'run-amend', '--tasks', ident, '--note', 'priority', '--priority', '1').returncode == 0
    assert queue.load()['events'][-1]['run'] == 'run-amend'
    assert cli(queue, 'transition', '--agent', 'run-retire', '--tasks', ident, '--state', 'Retired', '--note', 'gone').returncode == 0
    assert queue.load()['events'][-1]['run'] == 'run-retire'


def test_active_leases_never_enter_catalog_or_follow_new_branch(queue):
    (queue.home / '.gitignore').write_text('.runtime/\n.mutex\nqdb/\n', encoding='utf8')
    for command in [['git', 'init', '--quiet'], ['git', 'symbolic-ref', 'HEAD', 'refs/heads/main'], ['git', 'add', '.'], ['git', '-c', 'user.name=Test', '-c', 'user.email=test@example.invalid', 'commit', '-qm', 'Fixture']]:
        subprocess.run(command, cwd=queue.root, check=True, capture_output=True)
    if queue.authoritative():
        # See ADR-055: queue.db belongs to main; branch-local stores stay separate (Q011, Q026)
        (queue.home / 'qdb/queue-db.json').write_text(json.dumps(dict(mode='authoritative', branch='main')), encoding='utf8')
    original = module.Queue(queue.home)
    ids = change(original, 'add', [task('branch-local')])
    lease = change(original, 'claim', 'main-worker', ids, 'frontend')
    assert lease['token'] not in (queue.home / 'QUEUE.md').read_text()
    assert subprocess.run(['git', 'check-ignore', str(original.runtime / 'state.json')], cwd=queue.root, capture_output=True).returncode == 0
    subprocess.run(['git', 'checkout', '-qb', 'new-from-main'], cwd=queue.root, check=True, capture_output=True)
    fresh = module.Queue(queue.home)
    assert fresh.load()['claims'] == []
    assert fresh.load()['tasks'][0]['owner'] is None
    assert not fresh.authoritative()
    change(fresh, 'claim', 'fresh-worker', ids, 'frontend')
    subprocess.run(['git', 'checkout', '-q', 'main'], cwd=queue.root, check=True, capture_output=True)
    assert module.Queue(queue.home).load()['tasks'][0]['owner'] == 'main-worker'


def test_integration_mutex_conflict_leaves_outputs_unmodified(queue):
    ids, worker, integrator = staged(queue)
    queue.verify(integrator['token'], 'reviewer', worker['token'])
    queue.config['mode'] = 'apply-verified'
    busy = change(queue, 'add', [task('integration-window', '_apply')])
    change(queue, 'claim', 'another-integrator', busy, 'frontend')
    with pytest.raises(ValueError, match='BUSY'):
        change(queue, 'apply', integrator['token'], 'reviewer', worker['token'], 'Reviewed')
    assert (queue.root / 'src/a').read_text() == 'original'
    assert not (queue.runtime / 'reports' / integrator['token'] / 'apply/journal.json').exists()


def test_setup_failure_records_evidence_and_waiting(queue, monkeypatch):
    ids, worker, integrator = staged(queue)
    actual = module.subprocess.run
    def fail_setup(argv, **kwargs):
        if argv[:2] == ['git', '-c']:
            raise subprocess.CalledProcessError(1, argv, stderr=b'Git setup failed')
        return actual(argv, **kwargs)
    monkeypatch.setattr(module.subprocess, 'run', fail_setup)
    result = queue.verify(integrator['token'], 'reviewer', worker['token'])
    assert not result['passed']
    assert result['results'][0]['stderr'] == 'Git setup failed'
    assert queue.load()['tasks'][0]['state'] == 'Waiting'


def test_deferred_batch_blocks_ready_transition(queue):
    records = [task('waiting')]
    batch = task('batch', 'file:src/b')
    batch['type'] = 'verification'
    ids = change(queue, 'add', records + [batch])
    result = subprocess.run([sys.executable, str(SCRIPT), '--queue', str(queue.home), 'defer', '--tasks', ids[0], '--batch', ids[1], '--note', 'Browser verification pending'], capture_output=True)
    assert result.returncode == 0, result.stderr
    with pytest.raises(ValueError, match='Deferred verification'):
        change(queue, 'transition', ids[:1], 'Ready', 'Premature')
    assert queue.load()['batches'][0]['owner'] == ids[1]


def test_ignored_runtime_force_added_to_index_is_rejected(queue):
    (queue.home / '.gitignore').write_text('.runtime/\n.mutex\n', encoding='utf8')
    subprocess.run(['git', 'init', '-q'], cwd=queue.root, check=True, capture_output=True)
    path = queue.runtime / 'state.json'
    subprocess.run(['git', 'add', '-f', str(path)], cwd=queue.root, check=True, capture_output=True)
    with pytest.raises(ValueError, match='ownership artifacts'):
        queue.git_check()


def test_amend_sets_dependencies_criteria_and_refuses_cycles_and_terminal(queue):
    a, b = change(queue, 'add', [task('amend-a'), task('amend-b', 'file:src/b')])
    change(queue, 'amend', [b], 'order', [a], ['Run after a'])
    state = queue.load()
    tb = next(t for t in state['tasks'] if t['id'] == b)
    assert tb['dependencies'] == [a] and tb['criteria'][-1] == 'Run after a' and tb['notes'][-1].startswith('Amended: order')
    with pytest.raises(ValueError, match='cycle'):
        change(queue, 'amend', [a], 'cycle', [b])
    with pytest.raises(ValueError, match='Nothing to amend'):
        change(queue, 'amend', [a], 'noop')
    change(queue, 'transition', [a], 'Retired', 'gone')
    with pytest.raises(ValueError, match='Only an unclaimed Ready'):
        change(queue, 'amend', [a], 'x', None, ['late'])
    with pytest.raises(ValueError, match='never becomes Done'):
        change(queue, 'amend', [b], 'x', [a])


def test_amend_refuses_claimed_task(queue):
    ids = change(queue, 'add', [task('amend-c')])
    change(queue, 'claim', 'worker', ids, 'frontend')
    with pytest.raises(ValueError, match='Only an unclaimed Ready'):
        change(queue, 'amend', ids, 'x', None, ['late'])


def cli(queue, *args):
    return subprocess.run([sys.executable, str(SCRIPT), '--queue', str(queue.home), *args], capture_output=True, text=True)


def views(queue):
    return {path.name: path.read_bytes() for path in [queue.runtime / 'state.json', queue.home / 'QUEUE.md']}


def test_import_then_regenerate_gives_identical_files(queue):
    if queue.authoritative():
        assert cli(queue, 'qdb-import', '--state', 'shadow').returncode == 0
    assert not module.Queue(queue.home).authoritative()
    ids, worker, integrator = staged(queue)
    change(queue, 'add', [task('second', 'file:src/b')])
    before = views(queue)
    result = cli(queue, 'qdb-import', '--state', 'authoritative')
    assert result.returncode == 0, result.stderr
    report = json.loads(result.stdout)
    assert report['identical'] == {'state.json': True, 'QUEUE.md': True} and report['mode'] == 'authoritative'
    assert module.Queue(queue.home).authoritative()
    assert cli(queue, 'repair').returncode == 0
    assert views(queue) == before
    assert module.Queue(queue.home).load() == json.loads(before['state.json'])
    # See ADR-055: verify meta, tasks, and status tables read by Queue Monitor qdb.py
    import sqlite3
    connection = sqlite3.connect(queue.home / 'qdb/queue.db')
    meta = dict(connection.execute('SELECT k, v FROM meta'))
    assert meta['mode'] == 'authoritative' and meta['writer'] == 'tools/queue.py'
    assert connection.execute('SELECT COUNT(*) FROM tasks').fetchone()[0] == 2
    assert connection.execute("SELECT COUNT(*) FROM tasks WHERE state='Ready'").fetchone()[0] == 1
    assert connection.execute('SELECT COUNT(*) FROM status').fetchone()[0] == len(json.loads(before['state.json'])['events'])
    connection.close()


def test_import_refuses_flip_when_views_differ(queue):
    if queue.authoritative():
        assert cli(queue, 'qdb-import', '--state', 'shadow').returncode == 0
    change(module.Queue(queue.home), 'add', [task('one')])
    (queue.home / 'GOVERNANCE.md').write_text('# Rules changed after the last save\n', encoding='utf8')
    result = cli(queue, 'qdb-import', '--state', 'authoritative')
    assert result.returncode == 1 and 'mode left unchanged' in result.stderr
    assert not module.Queue(queue.home).authoritative()


def test_two_writers_in_parallel_lose_no_task(queue):
    def writer(name):
        for index in range(6):
            path = queue.home / f'input-{name}-{index}.json'
            path.write_text(json.dumps([task(f'{name}-{index}', 'file:src/' + ('a' if name == 'one' else 'b'))]), encoding='utf8')
            for _ in range(200):
                result = cli(queue, 'add', str(path), '--agent', f'writer-{name}')
                if result.returncode == 0:
                    break
                assert 'BUSY' in result.stderr, result.stderr
                time.sleep(0.01)
            else:
                pytest.fail('Queue stayed busy')
    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
        list(pool.map(writer, ['one', 'two']))
    state = queue.load()
    assert sorted(t['origin'] for t in state['tasks']) == sorted(f'{n}-{i}' for n in ['one', 'two'] for i in range(6))
    assert len({t['id'] for t in state['tasks']}) == 12 and state['next_id'] == 13
    assert queue.validate(state)['valid']


def test_writer_holding_an_old_database_copy_is_refused(queue):
    if not queue.authoritative():
        pytest.skip('generation check guards the database store only')
    change(queue, 'add', [task('one')])
    first, second = module.Queue(queue.home), module.Queue(queue.home)
    a, b = first.load(), second.load()
    first.add(a, [task('two')])
    first.save(a)
    second.add(b, [task('three')])
    with pytest.raises(ValueError, match='BUSY'):
        second.save(b)
    assert sorted(t['origin'] for t in queue.load()['tasks']) == ['one', 'two']


def test_verify_by_the_agent_that_staged_is_refused(queue):
    ids = change(queue, 'add', [task('self-check')])
    worker = change(queue, 'claim', 'builder', ids, 'frontend')
    proposal = queue.home / 'reports/self/proposal/src'
    proposal.mkdir(parents=True)
    (proposal / 'a').write_text('proposal', encoding='utf8')
    checked_stage(queue, worker['token'], 'builder', str(proposal.parent))
    own = change(queue, 'claim', 'builder', ids, 'integrator')
    with pytest.raises(ValueError, match='Independent verification'):
        queue.verify(own['token'], 'builder', worker['token'])
    assert not (queue.runtime / 'reports' / (own['token'] + '.verification.json')).exists()


def test_state_json_written_outside_the_tool_is_refused_then_adopted(queue):
    if not queue.authoritative():
        pytest.skip('database store only')
    change(queue, 'add', [task('one')])
    path = queue.runtime / 'state.json'
    state = json.loads(path.read_text(encoding='utf8'))
    state['tasks'][0]['notes'].append('written by another tool')
    path.write_text(json.dumps(state, indent=2), encoding='utf8', newline='\n')
    with pytest.raises(ValueError, match='outside the queue database'):
        queue.load()
    assert cli(queue, 'status', '--json').returncode == 1
    assert cli(queue, 'qdb-import').returncode == 0
    assert queue.load()['tasks'][0]['notes'] == ['written by another tool']
    assert cli(queue, 'validate').returncode == 0


def test_interrupted_view_write_after_database_write_recovers(queue, monkeypatch):
    if not queue.authoritative():
        pytest.skip('database store only')
    ids = change(queue, 'add', [task('one')])
    real = module.atomic
    def failing(path, text):
        if Path(path).name == 'state.json':
            raise OSError('interrupted before the view')
        return real(path, text)
    with monkeypatch.context() as patch:
        patch.setattr(module, 'atomic', failing)
        with pytest.raises(OSError):
            change(queue, 'claim', 'worker', ids, 'frontend')
    assert queue.load()['tasks'][0]['state'] == 'In progress'
    assert cli(queue, 'repair').returncode == 0
    assert json.loads((queue.runtime / 'state.json').read_text(encoding='utf8'))['tasks'][0]['state'] == 'In progress'


def test_shadow_build_over_the_database_falls_back_to_the_mirror(queue):
    if not queue.authoritative():
        pytest.skip('database store only')
    import os
    import sqlite3
    change(queue, 'add', [task('one')])
    target = queue.home / 'qdb/queue.db'
    other = queue.home / 'shadow.db'
    connection = sqlite3.connect(other)
    connection.execute('CREATE TABLE meta(k TEXT PRIMARY KEY, v TEXT)')
    connection.execute("INSERT INTO meta VALUES('mode', 'shadow')")
    connection.commit()
    connection.close()
    os.replace(other, target)
    assert [t['origin'] for t in queue.load()['tasks']] == ['one']
    change(queue, 'add', [task('two', 'file:src/b')])
    connection = sqlite3.connect(target)
    assert dict(connection.execute('SELECT k, v FROM meta'))['writer'] == 'tools/queue.py'
    connection.close()
    assert sorted(t['origin'] for t in queue.load()['tasks']) == ['one', 'two']


def test_mode_back_to_shadow_keeps_every_record(queue):
    if not queue.authoritative():
        pytest.skip('database store only')
    ids = change(queue, 'add', [task('one')])
    change(queue, 'claim', 'worker', ids, 'frontend')
    before = queue.load()
    assert cli(queue, 'qdb-import', '--state', 'shadow').returncode == 0
    legacy = module.Queue(queue.home)
    assert not legacy.authoritative()
    assert legacy.load() == before
    database = (queue.home / 'qdb/queue.db').read_bytes()
    change(legacy, 'add', [task('two', 'file:src/b')])
    assert (queue.home / 'qdb/queue.db').read_bytes() == database
    assert len(legacy.load()['tasks']) == 2


def test_database_is_for_its_branch_only(queue):
    if not queue.authoritative():
        pytest.skip('database store only')
    (queue.home / 'qdb/queue-db.json').write_text(json.dumps(dict(mode='authoritative', branch='some-other-branch')), encoding='utf8')
    database = (queue.home / 'qdb/queue.db').read_bytes()
    other = module.Queue(queue.home)
    assert not other.authoritative()
    change(other, 'add', [task('one')])
    assert (queue.home / 'qdb/queue.db').read_bytes() == database
    assert len(other.load()['tasks']) == 1


def scoped(queue):
    (queue.root / 'svc').mkdir()
    (queue.root / 'svc/api.py').write_text('original', encoding='utf8')
    queue.config['roles']['backend'] = ['stage', 'verify']
    queue.config['role_writable'] = {'backend': ['svc']}


def test_role_scoped_path_only_for_its_role(queue):
    scoped(queue)
    with pytest.raises(ValueError, match='limited to role backend'):
        change(queue, 'add', [task('scope-fe', 'file:svc/api.py')])
    ids = change(queue, 'add', [dict(task('scope-be', 'file:svc/api.py'), role='backend')])
    with pytest.raises(ValueError, match='not eligible'):
        change(queue, 'claim', 'worker', ids, 'frontend')
    with pytest.raises(ValueError, match='limited to role backend'):
        change(queue, 'amend', ids, 'move to frontend', None, None, None, None, None, 'frontend')
    change(queue, 'claim', 'worker', ids, 'backend')


def test_role_scoped_path_still_honours_forbidden(queue):
    scoped(queue)
    queue.config['forbidden'].append('svc/.env')
    with pytest.raises(ValueError, match='Protected boundary'):
        change(queue, 'add', [dict(task('scope-env', 'file:svc/.env'), role='backend')])


NOTE = 'Evidence: tests passed, report reports/x.md. Rollback: _archive/x. Review: each criterion checked.'


def tooling(origin='tool-1'):
    return dict(origin=origin, type='tooling', role='planner', description='Change the queue tool', criteria=['Tests pass'], resources=[])


def claimed_tooling(queue, origin='tool-1'):
    queue.config['roles']['planner'] = ['import', 'recover', 'validate']
    ids = change(queue, 'add', [tooling(origin)])
    change(queue, 'claim', 'builder', ids, 'planner')
    return ids


def test_complete_closes_tooling_task_with_independent_review(queue):
    ids = claimed_tooling(queue)
    change(queue, 'complete_tooling', ids, 'reviewer', NOTE)
    state = queue.load()
    done = next(t for t in state['tasks'] if t['id'] == ids[0])
    assert done['state'] == 'Done' and done['completion']['kind'] == 'tooling'
    assert done['completion']['builder'] == 'builder' and done['completion']['reviewer'] == 'reviewer'
    assert all(c.get('released') for c in state['claims'])
    assert state['events'][-1]['outcome'] == 'completed'
    assert queue.validate(state)['valid']


def test_complete_refusals(queue):
    ids = claimed_tooling(queue)
    with pytest.raises(ValueError, match='Independent review'):
        change(queue, 'complete_tooling', ids, 'builder', NOTE)
    with pytest.raises(ValueError, match='Note must name'):
        change(queue, 'complete_tooling', ids, 'reviewer', 'looks fine')
    with pytest.raises(ValueError, match='needs --tasks and --note'):
        change(queue, 'complete_tooling', ids, 'reviewer', '')
    other = change(queue, 'add', [task('not-tooling')])
    change(queue, 'claim', 'builder2', other, 'frontend')
    with pytest.raises(ValueError, match='only for tooling'):
        change(queue, 'complete_tooling', other, 'reviewer', NOTE)
    held = change(queue, 'add', [dict(tooling('tool-res'), resources=['file:src/b'])])
    change(queue, 'claim', 'builder3', held, 'planner')
    with pytest.raises(ValueError, match='holding resources'):
        change(queue, 'complete_tooling', held, 'reviewer', NOTE)
    ready = change(queue, 'add', [tooling('tool-ready')])
    with pytest.raises(ValueError, match='not In progress'):
        change(queue, 'complete_tooling', ready, 'reviewer', NOTE)


def test_validate_rejects_forged_tooling_done(queue):
    ids = claimed_tooling(queue)
    change(queue, 'complete_tooling', ids, 'reviewer', NOTE)
    state = queue.load()
    done = next(t for t in state['tasks'] if t['id'] == ids[0])
    done['completion']['reviewer'] = 'builder'
    with pytest.raises(ValueError, match='Tooling Done lacks'):
        queue.validate(state)
    done['completion'] = dict(review='x')
    with pytest.raises(ValueError, match='Done lacks verified output'):
        queue.validate(state)


def test_complete_one_of_two_tasks_keeps_the_claim_for_the_other(queue):
    queue.config['roles']['planner'] = ['import', 'recover', 'validate']
    ids = change(queue, 'add', [tooling('two-a'), tooling('two-b')])
    change(queue, 'claim', 'builder', ids, 'planner')
    change(queue, 'complete_tooling', [ids[0]], 'reviewer', NOTE)
    state = queue.load()
    claim = state['claims'][-1]
    assert claim['tasks'] == [ids[1]] and not claim.get('released')
    assert queue.validate(state)['valid']


def test_complete_round_trip_regenerates_identical_views(queue):
    ids = claimed_tooling(queue)
    change(queue, 'complete_tooling', ids, 'reviewer', NOTE)
    before = views(queue)
    assert cli(queue, 'repair').returncode == 0
    assert views(queue) == before
    if queue.authoritative():
        assert cli(queue, 'qdb-import', '--state', 'shadow').returncode == 0
        result = cli(queue, 'qdb-import', '--state', 'authoritative')
        assert result.returncode == 0, result.stderr
        assert json.loads(result.stdout)['identical'] == {'state.json': True, 'QUEUE.md': True}
        assert views(queue) == before


def test_amend_set_criteria_replaces_and_keeps_old_list(queue):
    ids = change(queue, 'add', [task('crit')])
    change(queue, 'amend', ids, 'reword', None, None, None, None, None, None, ['New one'])
    t = queue.load()['tasks'][0]
    assert t['criteria'] == ['New one'] and 'Verify it' in t['notes'][-2]


def test_audit_lists_human_chat_only_dead_and_repeated(queue):
    queue.config['roles']['planner'] = ['import', 'recover', 'validate']
    queue.config['roles']['human'] = []
    human = change(queue, 'add', [dict(task('ask'), role='human', resources=[])])
    tool = change(queue, 'add', [tooling('aud-tool')])
    gone = change(queue, 'add', [task('gone', 'file:src/b')])
    blocked = change(queue, 'add', [dict(task('blocked'), dependencies=gone)])
    change(queue, 'transition', gone, 'Retired', 'obsolete')
    picked = change(queue, 'add', [task('picked', 'file:src/shared')])
    for n in range(2):
        claim = change(queue, 'claim', f'w{n}', picked, 'frontend')
        change(queue, 'release', claim['token'], f'w{n}', 'nothing changed')
    report = queue.audit(queue.load())
    assert [t['id'] for t in report['human']] == [human[0][:7]]
    assert [t['id'] for t in report['chat_only']] == [tool[0][:7]]
    assert report['dead_dependencies'][0]['id'] == blocked[0][:7] and report['dead_dependencies'][0]['blocked_by'] == [gone[0][:7]]
    assert report['handed_back_twice'][0]['id'] == picked[0][:7] and report['handed_back_twice'][0]['handbacks'] == 2


def test_audit_cli_writes_nothing(queue):
    change(queue, 'add', [task('quiet')])
    before = views(queue)
    result = cli(queue, 'audit')
    assert result.returncode == 0, result.stderr
    assert set(json.loads(result.stdout)) >= {'human', 'chat_only', 'dead_dependencies', 'handed_back_twice'}
    assert views(queue) == before


RULES = '# Rules\n\n| Rule | Requirement and reason | Date and source |\n| --- | --- | --- |\n| Q001 | One task. | 2026-11-13, test |\n| Q002 | Supersedes Q001 for files: two tasks. | 2026-11-14, test |\n\nRule numbers are permanent.\n'


def rule(queue, *args, **kwargs):
    with queue.mutex():
        state = queue.load()
        result = queue.rule(state, 'operator', *args, **kwargs)
        queue.validate(state)
        queue.save(state)
        return result


def seeded(queue):
    (queue.home / 'GOVERNANCE.md').write_text(RULES, encoding='utf8', newline='\n')
    change(queue, 'add', [task('a')])
    return (queue.home / 'GOVERNANCE.md').read_bytes()


def row(queue, rid):
    return next(line for line in (queue.home / 'GOVERNANCE.md').read_text(encoding='utf8').split('\n') if line.startswith(f'| {rid} |'))


def test_rule_adds_row_migrates_status_and_regenerates_views_in_one_write(queue):
    # See ADR-055: rule command updates GOVERNANCE.md and views atomically (WQ00210, WQ00220)
    seeded(queue)
    assert rule(queue, 'Q003', 'Rules are added with the rule command.', '2026-11-30, test') == dict(rule='Q003', supersedes=[], partly=[])
    governance = (queue.home / 'GOVERNANCE.md').read_text(encoding='utf8')
    assert '| Rule | Requirement and reason | Date and source | Status |' in governance
    assert row(queue, 'Q001') == '| Q001 | One task. | 2026-11-13, test | Active, partly superseded by Q002 |'
    assert row(queue, 'Q003') == '| Q003 | Rules are added with the rule command. | 2026-11-30, test | Active |'
    lines = governance.split('\n')
    assert lines.index(row(queue, 'Q003')) == lines.index(row(queue, 'Q002')) + 1
    assert queue.rendered_rules() == governance
    assert (queue.home / 'QUEUE.md').read_text(encoding='utf8').startswith(governance)
    assert queue.load()['events'][-1]['outcome'] == 'rule-added'


def test_supersede_flips_old_status_and_current_rules_view(queue):
    seeded(queue)
    rule(queue, 'Q003', 'Sharper rule.', '2026-11-30, test', supersedes=['Q001'])
    assert row(queue, 'Q001') == '| Q001 | One task. | 2026-11-13, test | Superseded by Q003 |'
    assert row(queue, 'Q003') == '| Q003 | Supersedes Q001. Sharper rule. | 2026-11-30, test | Active |'
    rule(queue, 'Q004', 'Narrower.', '2026-11-30, test', partly=['Q002'])
    assert row(queue, 'Q002').endswith('| Active, partly superseded by Q004 |')
    assert row(queue, 'Q004').startswith('| Q004 | Supersedes Q002 in part. Narrower.')
    current = (queue.home / 'CURRENT-RULES.md').read_text(encoding='utf8')
    assert '| Q001 |' not in current and '| Q002 |' in current and '| Q003 |' in current and 'partly superseded by Q004' in current
    with pytest.raises(ValueError, match='Already fully superseded'):
        rule(queue, 'Q005', 'Again.', 'src', supersedes=['Q001'])


def test_rule_refusals_leave_governance_unchanged(queue):
    before = seeded(queue)
    for args, kwargs, message in [(('Q001', 'Again.', 'src'), {}, 'already exists'),
                                  (('Q2', 'Bad id.', 'src'), {}, 'three digits'),
                                  (('Q004', 'x', 'src'), dict(supersedes=['Q099']), 'does not exist'),
                                  (('Q004', 'a | b', 'src'), {}, 'one table cell'),
                                  (('Q004', '', 'src'), {}, 'required')]:
        with pytest.raises(ValueError, match=message):
            rule(queue, *args, **kwargs)
    assert (queue.home / 'GOVERNANCE.md').read_bytes() == before
    assert queue.rendered_rules() == before.decode('utf8')


def test_rule_failed_write_restores_governance(queue, monkeypatch):
    before = seeded(queue)
    monkeypatch.setattr(queue, 'render', lambda state: (_ for _ in ()).throw(OSError('disk full')))
    with pytest.raises(OSError):
        rule(queue, 'Q003', 'Lost.', 'src')
    assert (queue.home / 'GOVERNANCE.md').read_bytes() == before


def test_hand_edit_to_prose_is_rerendered_and_noted(queue):
    seeded(queue)
    events = lambda: [e['outcome'] for e in queue.load()['events']].count('rules-rerendered')
    assert events() == 1
    edited = RULES.replace('Rule numbers are permanent.', 'Rule numbers are permanent and never reused.')
    (queue.home / 'GOVERNANCE.md').write_text(edited, encoding='utf8')
    change(queue, 'add', [task('b', 'file:src/b')])
    assert queue.rendered_rules() == edited and events() == 2
    change(queue, 'add', [task('c', 'file:src/shared')])
    assert events() == 2


@pytest.mark.parametrize('edit, message', [
    (lambda t: t.replace('| Q001 | One task. |', '| Q001 | One task, reworded. |'), 'changed Q001'),
    (lambda t: t.replace('| Q001 | One task. | 2026-11-13, test |\n', ''), 'removed or renumbered Q001'),
    (lambda t: t.replace('| Q002 |', '| Q009 |'), 'removed or renumbered Q002'),
])
def test_hand_edit_to_a_rule_is_refused(queue, edit, message):
    seeded(queue)
    (queue.home / 'GOVERNANCE.md').write_text(edit(RULES), encoding='utf8')
    with pytest.raises(ValueError, match=message):
        change(queue, 'add', [task('b', 'file:src/b')])
    (queue.home / 'GOVERNANCE.md').write_text(RULES, encoding='utf8')
    change(queue, 'add', [task('b', 'file:src/b')])


def test_rule_cli_and_check(queue):
    seeded(queue)
    base = [sys.executable, '-X', 'utf8', str(SCRIPT), '--queue', str(queue.home), 'rule']
    command = base + ['--rule-id', 'Q003', '--text', 'By CLI.', '--source', '2026-11-30, test', '--supersedes', 'Q001']
    assert subprocess.run(command, capture_output=True, text=True).returncode == 0
    again = subprocess.run(command, capture_output=True, text=True)
    assert again.returncode == 1 and 'already exists' in again.stderr
    assert '| Q003 | Supersedes Q001. By CLI. | 2026-11-30, test | Active |' in (queue.home / 'QUEUE.md').read_text(encoding='utf8')
    assert subprocess.run(base + ['--check'], capture_output=True, text=True).returncode == 0
    (queue.home / 'CURRENT-RULES.md').write_text('stale', encoding='utf8')
    stale = subprocess.run(base + ['--check'], capture_output=True, text=True)
    assert stale.returncode == 1 and 'CURRENT-RULES.md' in stale.stdout

def test_hand_added_row_is_rerendered_and_noted(queue):
    seeded(queue)
    (queue.home / 'GOVERNANCE.md').write_text(RULES.replace('\n\nRule numbers', '\n| Q003 | Added by hand. | x |\n\nRule numbers'), encoding='utf8')
    change(queue, 'add', [task('b', 'file:src/b')])
    assert '| Q003 | Added by hand. |' in (queue.home / 'CURRENT-RULES.md').read_text(encoding='utf8')
    assert [e['outcome'] for e in queue.load()['events']].count('rules-rerendered') == 2

def test_migration_marks_old_supersessions_partly_only(queue):
    text = RULES.replace('\n\nRule numbers', '\n| Q003 | Supersedes Q002. Whole replacement. | x |\n\nRule numbers')
    (queue.home / 'GOVERNANCE.md').write_text(text, encoding='utf8')
    change(queue, 'add', [task('a')])
    rule(queue, 'Q004', 'Next.', 'src')
    assert row(queue, 'Q002').endswith('| Active, partly superseded by Q003 |')
    assert row(queue, 'Q001').endswith('| Active, partly superseded by Q002 |')
    assert '| Q002 |' in (queue.home / 'CURRENT-RULES.md').read_text(encoding='utf8')

def test_rule_status_fix_and_word_boundary(queue):
    text = RULES.replace('\n\nRule numbers', '\n| Q003 | Supersedes the close of WQ00203 (D022). Other. | x |\n\nRule numbers')
    (queue.home / 'GOVERNANCE.md').write_text(text, encoding='utf8')
    change(queue, 'add', [task('a')])
    rule(queue, 'Q004', 'Next.', 'src')
    assert row(queue, 'Q002').endswith('| Active |')
    with queue.mutex():
        state = queue.load()
        queue.rule_status(state, 'operator', 'Q002', 'Superseded by Q004', 'replaced whole')
        queue.save(state)
    assert row(queue, 'Q002').endswith('| Superseded by Q004 |')
    assert row(queue, 'Q002').startswith('| Q002 | Supersedes Q001 for files: two tasks. |')
    for status in ['Gone', 'Superseded by Q001', 'Superseded by Q099']:
        with pytest.raises(ValueError, match='Status is'):
            with queue.mutex():
                queue.rule_status(queue.load(), 'operator', 'Q002', status, 'x')

@pytest.mark.parametrize('edit', [
    lambda t: t.replace('| Q001 | One task. |', '| Q001 | One  task. |'),
    lambda t: t.replace('| Q001 |', '|  Q001  |'),
    lambda t: t.replace('2026-11-13, test |', '2026-11-13, test   |'),
])
def test_whitespace_only_edit_to_a_rule_is_rerendered(queue, edit):
    seeded(queue)
    (queue.home / 'GOVERNANCE.md').write_text(edit(RULES), encoding='utf8')
    change(queue, 'add', [task('b', 'file:src/b')])
    assert queue.rendered_rules() == edit(RULES)
    assert [e['outcome'] for e in queue.load()['events']].count('rules-rerendered') == 2


# WQ03118: a proposal retires a file into _to_delete (rule Q027) through precheck, stage, verify, apply and rollback
RETIRE_GATE = 'from pathlib import Path; assert Path("src/a").read_text()=="proposal"; assert not Path("src/b").exists()'


def retiring(queue, outputs=True, resources=('file:src/a', 'file:src/b'), retire=('src/b',)):
    queue.config['verification_commands'] = [['{python}', '-c', RETIRE_GATE if outputs else 'from pathlib import Path; assert not Path("src/b").exists()']]
    ids = change(queue, 'add', [dict(task('retire'), resources=list(resources))])
    worker = change(queue, 'claim', 'builder', ids, 'frontend')
    run = queue.home / 'reports/run'
    (run / 'proposal').mkdir(parents=True)
    if outputs:
        (run / 'proposal/src').mkdir()
        (run / 'proposal/src/a').write_text('proposal', encoding='utf8')
    (run / 'retire.json').write_text(json.dumps(list(retire)), encoding='utf8')
    return ids, worker, run / 'proposal'


def test_retirement_is_staged_verified_applied_and_rolled_back(queue):
    ids, worker, proposal = retiring(queue)
    result = queue.precheck(worker['token'], 'builder', str(proposal))
    assert result['passed'] and list(result['retired']) == ['src/b']
    report = change(queue, 'stage', worker['token'], 'builder', str(proposal))
    assert [o for o in report['outputs'] if o.get('retire')] == [dict(path='src/b', proposed=None, baseline=module.digest(queue.root / 'src/b'), retire=True)]
    assert (queue.root / 'src/b').read_text() == 'original'
    integrator = change(queue, 'claim', 'reviewer', ids, 'integrator')
    assert queue.verify(integrator['token'], 'reviewer', worker['token'])['passed']
    queue.config['mode'] = 'apply-verified'
    record = change(queue, 'apply', integrator['token'], 'reviewer', worker['token'], 'Reviewed all criteria')
    assert record['retired'] == {'src/b': '_to_delete/src/b'}
    assert not (queue.root / 'src/b').exists()
    assert (queue.root / '_to_delete/src/b').read_text() == 'original'
    assert (queue.root / 'src/a').read_text() == 'proposal'
    assert queue.load()['tasks'][0]['state'] == 'Done'
    followup = change(queue, 'add', [dict(task('retire-rollback'), resources=['file:src/a', 'file:src/b'])])
    owner = change(queue, 'claim', 'reviewer-rollback', followup, 'integrator')
    change(queue, 'rollback', owner['token'], 'reviewer-rollback', integrator['token'])
    assert (queue.root / 'src/b').read_text() == 'original'
    assert not (queue.root / '_to_delete/src/b').exists()
    assert (queue.root / 'src/a').read_text() == 'original'
    assert queue.load()['tasks'][0]['state'] == 'Done'


def test_retirement_only_proposal_adds_a_number_on_a_name_clash(queue):
    ids, worker, proposal = retiring(queue, outputs=False, resources=('file:src/b',))
    (queue.root / '_to_delete/src').mkdir(parents=True)
    (queue.root / '_to_delete/src/b').write_text('older', encoding='utf8')
    checked_stage(queue, worker['token'], 'builder', str(proposal))
    integrator = change(queue, 'claim', 'reviewer', ids, 'integrator')
    assert queue.verify(integrator['token'], 'reviewer', worker['token'])['passed']
    queue.config['mode'] = 'apply-verified'
    record = change(queue, 'apply', integrator['token'], 'reviewer', worker['token'], 'Reviewed')
    assert record['retired'] == {'src/b': '_to_delete/src/b-2'}
    assert (queue.root / '_to_delete/src/b').read_text() == 'older'
    assert (queue.root / '_to_delete/src/b-2').read_text() == 'original'
    assert recovered_state(queue) == 'Already finalized'


def recovered_state(queue):
    state = queue.load()
    claim = next(c for c in state['claims'] if c['agent'] == 'reviewer')
    return change(queue, 'recover_apply', claim['token'], 'reviewer')['state']


def test_retirement_refusals(queue):
    ids, worker, proposal = retiring(queue, resources=('file:src/a',))
    assert queue.precheck(worker['token'], 'builder', str(proposal))['passed']
    with pytest.raises(ValueError, match='Undeclared retirement'):
        change(queue, 'stage', worker['token'], 'builder', str(proposal))
    run = proposal.parent
    for listing, message in [('{"src/b": 1}', 'JSON list'), ('["src/missing"]', 'does not exist'), ('["src/b", "src/b"]', 'twice'),
                             ('["reference/x"]', 'Protected boundary'), ('["src/a"]', 'Both a proposal output')]:
        (run / 'retire.json').write_text(listing, encoding='utf8')
        with pytest.raises(ValueError, match=message):
            queue.precheck(worker['token'], 'builder', str(proposal))


def test_retired_file_changed_after_precheck_or_present_in_checks_is_refused(queue):
    ids, worker, proposal = retiring(queue)
    assert queue.precheck(worker['token'], 'builder', str(proposal))['passed']
    (queue.root / 'src/b').write_text('edited', encoding='utf8')
    with pytest.raises(ValueError, match='missing, changed or not snapshotted'):
        change(queue, 'stage', worker['token'], 'builder', str(proposal))
    (queue.root / 'src/b').write_text('original', encoding='utf8')
    (proposal.parent / 'retire.json').write_text('[]', encoding='utf8')
    queue.config['verification_commands'] = [['{python}', '-c', 'pass']]
    assert queue.precheck(worker['token'], 'builder', str(proposal))['passed']
    (proposal.parent / 'retire.json').write_text('["src/b"]', encoding='utf8')
    with pytest.raises(ValueError, match='changed since precheck'):
        change(queue, 'stage', worker['token'], 'builder', str(proposal))
    queue.config['verification_commands'] = [['{python}', '-c', RETIRE_GATE]]
    result = queue.precheck(worker['token'], 'builder', str(proposal))
    assert result['passed'], result['failed']


def test_session_id_resolution_and_unfenced_logging(queue, monkeypatch):
    # See ADR-074: WQ03289 session id uses rcw- basename of $HOME or explicit --session, never hostname or parent PID
    monkeypatch.setenv('HOME', '/Users/localdev')
    assert module.resolve_session() == 'unfenced'
    assert module.resolve_session('sess-explicit-1') == 'sess-explicit-1'
    monkeypatch.setenv('HOME', '/sessions/rcw-01abc999xyz')
    assert module.resolve_session() == 'rcw-01abc999xyz'
    assert module.resolve_session('ignored-override') == 'rcw-01abc999xyz'
    monkeypatch.setenv('HOME', str(queue.home.parent / 'plain-home'))
    ids = change(queue, 'add', [task('unfenced-stage')])
    claim = change(queue, 'claim', 'builder-unf', ids, 'frontend')
    assert claim['session'] == 'unfenced' and claim['host']
    assert 'unfenced' in queue.load()['events'][-1]['changed']
    proposal = queue.home / 'reports/unf/proposal/src'
    proposal.mkdir(parents=True)
    (proposal / 'a').write_text('proposal', encoding='utf8')
    assert queue.precheck(claim['token'], 'builder-unf', str(proposal.parent))['passed']
    report = change(queue, 'stage', claim['token'], 'builder-unf', str(proposal.parent))
    assert report['session'] == 'unfenced' and report['host'] == claim['host']
    assert 'unfenced' in queue.load()['events'][-1]['changed']


def test_session_token_integrator_fencing_blocks_same_session_and_allows_different(queue, monkeypatch):
    # See ADR-074: WQ03289 inject distinct/identical session ids across claim, verify, apply and complete
    queue.config['mode'] = 'apply-verified'
    ids = change(queue, 'add', [task('fenced-prop')])
    worker = change(queue, 'claim', 'Opus-49-20261216-0900', ids, 'frontend', 'rcw-same-session-01')
    assert worker['session'] == 'rcw-same-session-01' and worker['host']
    proposal = queue.home / 'reports/fenced/proposal/src'
    proposal.mkdir(parents=True)
    (proposal / 'a').write_text('proposal', encoding='utf8')
    assert queue.precheck(worker['token'], 'Opus-49-20261216-0900', str(proposal.parent))['passed']
    report = change(queue, 'stage', worker['token'], 'Opus-49-20261216-0900', str(proposal.parent), 'rcw-same-session-01')
    assert report['session'] == 'rcw-same-session-01' and report['host'] == worker['host']
    with pytest.raises(ValueError, match='Same-session integrator claim refused'):
        change(queue, 'claim', 'Opus-49-int-20261216-0905', ids, 'integrator', 'rcw-same-session-01')
    monkeypatch.setenv('HOME', '/sessions/rcw-same-session-01')
    res_cli = cli(queue, 'claim', '--agent', 'Opus-49-int-alias', '--role', 'integrator', '--tasks', ids[0])
    assert res_cli.returncode == 1 and 'Same-session integrator claim refused' in res_cli.stderr
    monkeypatch.setenv('HOME', str(queue.home.parent / 'plain-home'))
    unf_int = change(queue, 'claim', 'Opus-49-int-20261216-0906', ids, 'integrator')
    with pytest.raises(ValueError, match='Independent verification required: session rcw-same-session-01'):
        queue.verify(unf_int['token'], 'Opus-49-int-20261216-0906', worker['token'], session='rcw-same-session-01')
    ver = queue.verify(unf_int['token'], 'Opus-49-int-20261216-0906', worker['token'], session='rcw-other-session-02')
    assert ver['passed'] and ver['session'] == 'rcw-other-session-02'
    with pytest.raises(ValueError, match='Independent integrator required: session rcw-same-session-01'):
        change(queue, 'apply', unf_int['token'], 'Opus-49-int-20261216-0906', worker['token'], 'Reviewed all criteria', 'rcw-same-session-01')
    applied = change(queue, 'apply', unf_int['token'], 'Opus-49-int-20261216-0906', worker['token'], 'Reviewed all criteria', 'rcw-other-session-02')
    assert applied['state'] == 'Applied' and applied['session'] == 'rcw-other-session-02'
    assert (queue.root / 'src/a').read_text(encoding='utf8') == 'proposal'


def test_complete_tooling_fenced_by_session_id(queue):
    # See ADR-074: WQ03289 complete refuses same session under different run name and accepts distinct session
    queue.config['roles']['planner'] = ['import', 'recover', 'validate']
    ids = change(queue, 'add', [tooling('tool-fenced')])
    change(queue, 'claim', 'planner-build', ids, 'planner', 'rcw-tool-sess-1')
    with pytest.raises(ValueError, match='Independent review required: session rcw-tool-sess-1'):
        change(queue, 'complete_tooling', ids, 'planner-int-alias', NOTE, 'rcw-tool-sess-1')
    assert queue.load()['tasks'][0]['state'] == 'In progress'
    change(queue, 'complete_tooling', ids, 'planner-reviewer', NOTE, 'rcw-tool-sess-2')
    done = queue.load()['tasks'][0]
    assert done['state'] == 'Done'
    assert done['completion']['builder_session'] == 'rcw-tool-sess-1'
    assert done['completion']['reviewer_session'] == 'rcw-tool-sess-2'
    assert queue.validate(queue.load())['valid']


def test_subset_stage_only_and_drop_partitions_and_integrates(queue):
    # See ADR-074: WQ03288 stage --only/--drop partitions claim, keeps only passing tasks on report/claim, and applies
    queue.config['mode'] = 'apply-verified'
    id_a, id_b = change(queue, 'add', [task('sub-a', 'file:src/a'), task('sub-b', 'file:src/b')])
    worker = change(queue, 'claim', 'train-builder', [id_a, id_b], 'frontend', 'rcw-sub-build-1')
    proposal = queue.home / 'reports/sub/proposal/src'
    proposal.mkdir(parents=True)
    (proposal / 'a').write_text('proposal', encoding='utf8')
    (proposal / 'b').write_text('proposal-b', encoding='utf8')
    assert queue.precheck(worker['token'], 'train-builder', str(proposal.parent))['passed']
    for bad_only, bad_drop, msg in [
        ([id_a], [], 'requires both --only and --drop'),
        ([id_a], [id_a, id_b], 'disjoint and exactly partition'),
        ([id_a], ['WQ99999'], 'disjoint and exactly partition'),
    ]:
        with pytest.raises(ValueError, match=msg):
            change(queue, 'stage', worker['token'], 'train-builder', str(proposal.parent), 'rcw-sub-build-1', bad_only, bad_drop, 'drop note')
    with pytest.raises(ValueError, match='Undeclared proposal output'):
        change(queue, 'stage', worker['token'], 'train-builder', str(proposal.parent), 'rcw-sub-build-1', [id_a], [id_b], 'drop b')
    assert all(t['state'] == 'In progress' for t in queue.load()['tasks'])
    proposal_a = queue.home / 'reports/sub_a/proposal/src'
    proposal_a.mkdir(parents=True)
    (proposal_a / 'a').write_text('proposal', encoding='utf8')
    assert queue.precheck(worker['token'], 'train-builder', str(proposal_a.parent))['passed']
    res = cli(
        queue, 'stage', str(proposal_a.parent), '--agent', 'train-builder', '--claim', worker['token'],
        '--session', 'rcw-sub-build-1', '--only', id_a, '--drop', id_b, '--note', 'Blocked on upstream fix for b',
    )
    assert res.returncode == 0, res.stderr
    report = json.loads(res.stdout)
    stored_report = json.loads((queue.runtime / 'reports' / (worker['token'] + '.json')).read_text(encoding='utf8'))
    state = queue.load()
    stored_claim = next(c for c in state['claims'] if c['token'] == worker['token'])
    assert report['tasks'] == [id_a]
    assert stored_report['tasks'] == [id_a]
    assert stored_claim['tasks'] == [id_a]
    ta = next(t for t in state['tasks'] if t['id'] == id_a)
    tb = next(t for t in state['tasks'] if t['id'] == id_b)
    assert ta['state'] == 'Waiting' and ta['evidence']
    assert tb['state'] == 'Ready' and tb['owner'] is None and tb['claim'] is None
    assert tb['evidence'] == [] and tb['notes'][-1] == 'Blocked on upstream fix for b'
    integrator = change(queue, 'claim', 'train-integrator', [id_a], 'integrator', 'rcw-sub-verify-2')
    ver = queue.verify(integrator['token'], 'train-integrator', worker['token'], session='rcw-sub-verify-2')
    assert ver['passed']
    applied = change(queue, 'apply', integrator['token'], 'train-integrator', worker['token'], 'Reviewed subset criteria', 'rcw-sub-verify-2')
    assert applied['state'] == 'Applied' and applied['tasks'] == [id_a]
    assert (queue.root / 'src/a').read_text(encoding='utf8') == 'proposal'
    final_state = queue.load()
    assert next(t for t in final_state['tasks'] if t['id'] == id_a)['state'] == 'Done'
    assert next(t for t in final_state['tasks'] if t['id'] == id_b)['state'] == 'Ready'
    assert queue.validate(final_state)['valid']


def test_claim_add_paths_widens_in_place_and_refuses_atomically(queue):
    # See ADR-074: WQ03288 claim --add-paths widens open claim under same token, updates task resources, and is all-or-none
    scoped(queue)
    (queue.home / 'config.json').write_text(json.dumps(queue.config), encoding='utf8', newline='\n')
    (queue.root / 'src/c').write_text('original-c', encoding='utf8')
    (queue.root / 'src/d').write_text('original-d', encoding='utf8')
    id_main, id_busy, id_ret = change(queue, 'add', [
        task('widen-main', 'file:src/a'),
        task('widen-busy', 'file:src/c'),
        task('widen-ret', 'file:src/d'),
    ])
    change(queue, 'transition', [id_ret], 'Retired', 'retired d', (), 'planner-test')
    claim_main = change(queue, 'claim', 'worker-main', [id_main], 'frontend', 'rcw-widen-1')
    change(queue, 'claim', 'worker-other', [id_busy], 'frontend', 'rcw-widen-2')
    snap_before = queue.load()
    for bad_paths, expected_err in [
        (['file:src/b', 'file:src/c'], 'BUSY'),
        (['file:src/b', 'file:src/d'], 'Retired resource'),
        (['file:src/b', 'file:svc/api.py'], 'limited to role backend'),
        (['file:src/b', 'file:reference/book'], 'Protected boundary'),
    ]:
        res_bad = cli(
            queue, 'claim', '--agent', 'worker-main', '--claim', claim_main['token'],
            '--session', 'rcw-widen-1', '--add-paths', *bad_paths,
        )
        assert res_bad.returncode == 1 and expected_err in res_bad.stderr
        assert queue.load() == snap_before
        assert not (queue.runtime / 'reports' / claim_main['token'] / 'baseline/src/b').exists()
    res_ok = cli(
        queue, 'claim', '--agent', 'worker-main', '--claim', claim_main['token'],
        '--session', 'rcw-widen-1', '--add-paths', 'file:src/b', 'file:src/shared',
    )
    assert res_ok.returncode == 0, res_ok.stderr
    widened = json.loads(res_ok.stdout)
    assert widened['token'] == claim_main['token']
    assert widened['resources'] == ['_shared', 'file:src/a', 'file:src/b', 'file:src/shared']
    assert widened['baseline']['src/b'] == module.digest(queue.root / 'src/b')
    assert widened['baseline']['src/shared'] == module.digest(queue.root / 'src/shared')
    assert (queue.runtime / 'reports' / claim_main['token'] / 'baseline/src/b').read_text(encoding='utf8') == 'original'
    after = queue.load()
    t_main = next(t for t in after['tasks'] if t['id'] == id_main)
    assert t_main['resources'] == ['file:src/a', 'file:src/b', 'file:src/shared']
    proposal = queue.home / 'reports/widened/proposal/src'
    proposal.mkdir(parents=True)
    (proposal / 'a').write_text('proposal', encoding='utf8')
    (proposal / 'b').write_text('widened-b', encoding='utf8')
    assert queue.precheck(claim_main['token'], 'worker-main', str(proposal.parent))['passed']
    staged_rep = change(queue, 'stage', claim_main['token'], 'worker-main', str(proposal.parent), 'rcw-widen-1')
    assert sorted(o['path'] for o in staged_rep['outputs']) == ['src/a', 'src/b']
    assert queue.validate(queue.load())['valid']


def test_precheck_rejects_crlf_posix_commands_and_hardcoded_tmp(queue):
    # See ADR-074: WQ03287 precheck rejects CRLF in .sh/.py, POSIX-only shell commands, and /tmp/ without tempfile/TMPDIR
    queue.config['verification_commands'] = [['{python}', '-c', 'pass']]
    (queue.home / 'config.json').write_text(json.dumps(queue.config), encoding='utf8', newline='\n')
    ids = change(queue, 'add', [task('win-precheck', 'folder:src')])
    claim = change(queue, 'claim', 'worker-win', ids, 'frontend', 'rcw-win-1')
    p_crlf_py = queue.home / 'reports/win_crlf_py/proposal/src'
    p_crlf_py.mkdir(parents=True)
    (p_crlf_py / 'helper.py').write_bytes(b'x = 1\r\ny = 2\r\n')
    res_crlf = cli(queue, 'precheck', str(p_crlf_py.parent), '--agent', 'worker-win', '--claim', claim['token'])
    assert res_crlf.returncode == 1
    body_crlf = json.loads(res_crlf.stdout)
    assert body_crlf['passed'] is False and 'CRLF' in body_crlf['failed'][0]['output']
    p_crlf_sh = queue.home / 'reports/win_crlf_sh/proposal/src'
    p_crlf_sh.mkdir(parents=True)
    (p_crlf_sh / 'run.sh').write_bytes(b'#!/bin/sh\r\necho ok\r\n')
    assert queue.precheck(claim['token'], 'worker-win', str(p_crlf_sh.parent))['passed'] is False
    for idx, (fname, content, expected) in enumerate([
        ('posix.sh', b'#!/bin/sh\ncp -r a b\nrm -rf c\nln -s d e\n', 'cp -r'),
        ('posix.py', b'import subprocess\nsubprocess.run(["rm", "-rf", "dist"])\n', 'rm -rf'),
        ('bad_tmp.py', b'from pathlib import Path\nPath("/tmp/output.json").write_text("x")\n', '/tmp/'),
        ('bad_tmp.ts', b'const outPath = "/tmp/snapshot.png";\nexport default outPath;\n', '/tmp/'),
    ]):
        pdir = queue.home / f'reports/win_bad_{idx}/proposal/src'
        pdir.mkdir(parents=True)
        (pdir / fname).write_bytes(content)
        out = queue.precheck(claim['token'], 'worker-win', str(pdir.parent))
        assert out['passed'] is False and expected in out['failed'][0]['output']
    p_ok = queue.home / 'reports/win_ok/proposal/src'
    p_ok.mkdir(parents=True)
    (p_ok / 'good_tmp.py').write_bytes(b'import os, tempfile\np = os.environ.get("TMPDIR") or tempfile.gettempdir()\n')
    (p_ok / 'good_tmp.ts').write_bytes(b'const base = process.env.TMPDIR ?? "/tmp/fallback";\nexport default base;\n')
    res_ok = queue.precheck(claim['token'], 'worker-win', str(p_ok.parent))
    assert res_ok['passed'] is True


def test_manifest_and_verify_path_separator_equivalence(queue):
    # See ADR-074: WQ03287 resource, retirements, manifest, verify and apply treat a\b and a/b identically
    queue.config['mode'] = 'apply-verified'
    (queue.home / 'config.json').write_text(json.dumps(queue.config), encoding='utf8', newline='\n')
    assert queue.resource('file:src\\a') == queue.resource('file:src/a') == 'file:src/a'
    ids = change(queue, 'add', [dict(task('sep-eq'), resources=['file:src\\a', 'file:src\\b'])])
    worker = change(queue, 'claim', 'builder-sep', ids, 'frontend', 'rcw-sep-1')
    run_dir = queue.home / 'reports/sep'
    (run_dir / 'proposal/src').mkdir(parents=True)
    (run_dir / 'proposal/src/a').write_text('proposal', encoding='utf8', newline='\n')
    (run_dir / 'retire.json').write_text(json.dumps(['src\\b']), encoding='utf8', newline='\n')
    queue.config['verification_commands'] = [['{python}', '-c', RETIRE_GATE]]
    pre = queue.precheck(worker['token'], 'builder-sep', str(run_dir / 'proposal'))
    assert pre['passed'] and list(pre['retired']) == ['src/b']
    pre_path = queue.home / 'reports/builder-sep/precheck.json'
    pre_rec = json.loads(pre_path.read_text(encoding='utf8'))
    pre_rec['outputs'] = {'src\\a': pre_rec['outputs']['src/a']}
    pre_rec['retired'] = {'src\\b': pre_rec['retired']['src/b']}
    pre_path.write_text(json.dumps(pre_rec, indent=2), encoding='utf8', newline='\n')
    staged_rep = change(queue, 'stage', worker['token'], 'builder-sep', str(run_dir / 'proposal'), 'rcw-sep-1')
    rep_path = queue.runtime / 'reports' / (worker['token'] + '.json')
    rep_json = json.loads(rep_path.read_text(encoding='utf8'))
    for item in rep_json['outputs']:
        item['path'] = item['path'].replace('/', '\\')
    rep_json['shared'] = {k.replace('/', '\\'): v for k, v in rep_json['shared'].items()}
    rep_path.write_text(json.dumps(rep_json, indent=2), encoding='utf8', newline='\n')
    integrator = change(queue, 'claim', 'integrator-sep', ids, 'integrator', 'rcw-sep-2')
    ver = queue.verify(integrator['token'], 'integrator-sep', worker['token'], session='rcw-sep-2')
    assert ver['passed']
    ver_path = queue.runtime / 'reports' / (integrator['token'] + '.verification.json')
    ver_json = json.loads(ver_path.read_text(encoding='utf8'))
    for item in ver_json['outputs']:
        item['path'] = item['path'].replace('/', '\\')
    ver_path.write_text(json.dumps(ver_json, indent=2), encoding='utf8', newline='\n')
    applied = change(queue, 'apply', integrator['token'], 'integrator-sep', worker['token'], 'Reviewed separator equivalence', 'rcw-sep-2')
    assert applied['state'] == 'Applied'
    assert (queue.root / 'src/a').read_text(encoding='utf8') == 'proposal'
    assert (queue.root / '_to_delete/src/b').read_text(encoding='utf8') == 'original'
    assert queue.validate(queue.load())['valid']


def test_preflight_pass_low_disk_and_missing_chromium_refusals(queue, monkeypatch):
    # See ADR-074: WQ03285 preflight command and claim-time enforcement before writing any lock, state.json, or queue.db
    (queue.root / 'frontend/src/features').mkdir(parents=True)
    (queue.root / 'frontend/src/features/SetsPage.tsx').write_text('export const x = 1;\n', encoding='utf8')
    queue.config['writable'].append('frontend')
    queue.config['roles']['e2e'] = ['stage', 'verify']
    (queue.home / 'config.json').write_text(json.dumps(queue.config), encoding='utf8', newline='\n')
    route_id, plain_id = change(queue, 'add', [
        dict(task('route-fe', 'file:frontend/src/features/SetsPage.tsx'), description='Fix /sets route layout'),
        task('plain-nonroute', 'file:src/a'),
    ])
    calls = {'n': 0}
    def fake_browser_ok():
        calls['n'] += 1
        return True, 'playwright-node 156.0'
    monkeypatch.setattr(queue, '_probe_chromium', fake_browser_ok)
    pf_ok = queue.preflight(state=queue.load(), ids=[route_id], role='frontend')
    assert pf_ok['ok'] is True and pf_ok['checks']['chromium']['cached'] is False and calls['n'] == 1
    pf_cached = queue.preflight(state=queue.load(), ids=[route_id], role='frontend')
    assert pf_cached['ok'] is True and pf_cached['checks']['chromium']['cached'] is True and calls['n'] == 1
    before_views = views(queue)
    before_db = (queue.home / 'qdb/queue.db').read_bytes() if queue.authoritative() else None
    before_locks = sorted(p.name for p in (queue.runtime / 'locks').glob('*'))
    monkeypatch.setattr(queue, '_disk_free_bytes', lambda p: 100 * 1024 * 1024)
    pf_low = queue.preflight(check_browser=False)
    assert pf_low['ok'] is False and set(pf_low['failed']) == {'tmpdir_disk', 'root_disk'}
    with pytest.raises(ValueError, match='PREFLIGHT FAILED'):
        change(queue, 'claim', 'worker-lowdisk', [plain_id], 'frontend', 'rcw-pf-1')
    assert views(queue) == before_views
    assert sorted(p.name for p in (queue.runtime / 'locks').glob('*')) == before_locks
    if queue.authoritative():
        assert (queue.home / 'qdb/queue.db').read_bytes() == before_db
    monkeypatch.setattr(queue, '_disk_free_bytes', lambda p: 2 * 1024 * 1024 * 1024)
    cache_file = queue.runtime / 'preflight-cache.json'
    if cache_file.exists():
        cache_file.write_text('{}', encoding='utf8', newline='\n')
    monkeypatch.setattr(queue, '_probe_chromium', lambda: (False, 'Executable does not exist'))
    pf_no_chr = queue.preflight(state=queue.load(), ids=[route_id], role='frontend')
    assert pf_no_chr['ok'] is False and pf_no_chr['failed'] == ['chromium']
    with pytest.raises(ValueError, match='PREFLIGHT FAILED \\(chromium\\)'):
        change(queue, 'claim', 'worker-nobrowser', [route_id], 'frontend', 'rcw-pf-2')
    assert views(queue) == before_views
    assert sorted(p.name for p in (queue.runtime / 'locks').glob('*')) == before_locks
    if queue.authoritative():
        assert (queue.home / 'qdb/queue.db').read_bytes() == before_db
    claimed_plain = change(queue, 'claim', 'worker-plain', [plain_id], 'frontend', 'rcw-pf-3')
    assert claimed_plain['token']
    res_cli_ok = cli(queue, 'preflight', '--no-browser')
    assert res_cli_ok.returncode == 0 and json.loads(res_cli_ok.stdout)['ok'] is True
    assert queue.validate(queue.load())['valid']


def test_housekeep_30min_watchdog_keeps_29min_releases_31min_and_fences_token(queue):
    # See ADR-074: WQ03286 30-min watchdog keeps 29-min claims, releases 31-min claims to Ready as 'stopped: no heartbeat', and fences tokens
    real_cfg = json.loads((SCRIPT.parents[1] / 'config.json').read_text(encoding='utf8'))
    assert real_cfg['stale_seconds'] == 1800
    queue.config['stale_seconds'] = 1800
    (queue.home / 'config.json').write_text(json.dumps(queue.config), encoding='utf8', newline='\n')
    t_live, t_stale, t_shared, t_staged = change(queue, 'add', [
        task('live-29m', 'file:src/a'),
        task('stale-31m', 'file:src/b'),
        task('stale-shared', 'file:src/shared'),
        task('staged-for-int', 'file:src/c'),
    ])
    (queue.root / 'src/a').write_text('proposal', encoding='utf8')
    (queue.root / 'src/c').write_text('orig-c\n', encoding='utf8')
    stager = change(queue, 'claim', 'worker-stager', [t_staged], 'frontend', 'rcw-hk-stage')
    prop_dir = queue.home / 'reports/worker-stager/proposal'
    (prop_dir / 'src').mkdir(parents=True)
    (prop_dir / 'src/c').write_text('next-c\n', encoding='utf8')
    assert queue.precheck(stager['token'], 'worker-stager', prop_dir)['passed']
    change(queue, 'stage', stager['token'], 'worker-stager', prop_dir, 'rcw-hk-stage')

    c_live = change(queue, 'claim', 'worker-live', [t_live], 'frontend', 'rcw-hk-live')
    c_stale = change(queue, 'claim', 'worker-silent', [t_stale], 'frontend', 'rcw-hk-silent')
    c_shared = change(queue, 'claim', 'worker-shared', [t_shared], 'frontend', 'rcw-hk-shared')
    assert '_shared' in c_shared['resources']
    c_int = change(queue, 'claim', 'int-silent', [t_staged], 'integrator', 'rcw-hk-int')

    now_ts = time.time()
    with queue.mutex():
        st_age = queue.load()
        for cl in st_age['claims']:
            if cl['token'] == c_live['token']:
                cl['heartbeat'] = now_ts - (29 * 60)
            elif cl['token'] in {c_stale['token'], c_shared['token'], c_int['token']}:
                cl['heartbeat'] = now_ts - (31 * 60)
        queue.save(st_age)

    hk_res = cli(queue, 'housekeep', '--agent', 'watchdog-hk')
    assert hk_res.returncode == 0, hk_res.stderr + hk_res.stdout
    hk_payload = json.loads(hk_res.stdout)
    assert hk_payload['stale_seconds'] == 1800
    assert hk_payload['active_kept'] == 1
    released_tokens = {r['token'] for r in hk_payload['released']}
    assert released_tokens == {c_stale['token'], c_shared['token'], c_int['token']}
    assert all(r['note'] == 'stopped: no heartbeat' for r in hk_payload['released'])

    st_after = queue.load()
    by_id = {t['id']: t for t in st_after['tasks']}
    assert by_id[t_live]['state'] == 'In progress' and by_id[t_live]['owner'] == 'worker-live'
    for tid, back in ((t_stale, 'Ready'), (t_shared, 'Ready'), (t_staged, 'Waiting')):  # staged work still waits for a check
        assert by_id[tid]['state'] == back and by_id[tid]['owner'] is None and by_id[tid]['claim'] is None
        assert by_id[tid]['notes'][-1] == 'stopped: no heartbeat'

    stale_prop = queue.home / 'reports/worker-silent/proposal'
    (stale_prop / 'src').mkdir(parents=True)
    (stale_prop / 'src/b').write_text('late\n', encoding='utf8')
    assert cli(queue, 'heartbeat', '--agent', 'worker-silent', '--claim', c_stale['token']).returncode != 0
    assert cli(queue, 'release', '--agent', 'worker-silent', '--claim', c_stale['token'], '--note', 'late').returncode != 0
    assert cli(queue, 'precheck', str(stale_prop), '--agent', 'worker-silent', '--claim', c_stale['token']).returncode != 0
    assert cli(queue, 'stage', str(stale_prop), '--agent', 'worker-silent', '--claim', c_stale['token']).returncode != 0
    assert cli(queue, 'verify', '--agent', 'int-silent', '--claim', c_int['token'], '--proposal', stager['token'], '--session', 'rcw-hk-int').returncode != 0
    assert cli(queue, 'apply', '--agent', 'int-silent', '--claim', c_int['token'], '--proposal', stager['token'], '--note', 'late apply', '--session', 'rcw-hk-int').returncode != 0

    reclaimed_shared = change(queue, 'claim', 'worker-fresh-shared', [t_shared], 'frontend', 'rcw-hk-fresh')
    assert '_shared' in reclaimed_shared['resources']
    before_noop = views(queue)
    hk_noop = cli(queue, 'housekeep', '--agent', 'watchdog-hk')
    assert hk_noop.returncode == 0 and json.loads(hk_noop.stdout)['released'] == []
    assert views(queue) == before_noop
    assert queue.validate(queue.load())['valid']



def finish_views(queue):
    return json.loads((queue.runtime / 'views-manifest.json').read_text(encoding='utf8'))


def checks_queue(queue, **settings):
    """Two shared check files, a cloud-lane file and ordinary files, all writable."""
    config = json.loads((queue.home / 'config.json').read_text(encoding='utf8'))
    config['writable'] = ['src', 'tests']
    config['stale_seconds'] = 1800
    config['mode'] = 'apply-verified'
    config['roles'].update(backend=['stage'], human=[])
    config['next'] = dict(settings)
    (queue.home / 'config.json').write_text(json.dumps(config), encoding='utf8')
    fresh = module.Queue(queue.home)
    return fresh


def check_row(origin, family, layer='dom'):
    return dict(origin=origin, description=f'Coverage: an executable check for design-system rule {family}-1 ({layer}, x.md): y', criteria=['c'],
                resources=[f'file:tests/design-system/checks/{family}.yaml'])


def test_views_write_only_what_changed_and_repair_rewrites_all(queue, monkeypatch):
    ids = change(queue, 'add', [task('a'), task('b', 'file:src/b')])
    first = change(queue, 'claim', 'one', ids[:1], 'frontend')
    change(queue, 'release', first['token'], 'one', 'cannot reach the page')
    written = []
    real = module.atomic
    monkeypatch.setattr(module, 'atomic', lambda path, text: (written.append(Path(path).name), real(path, text))[1])
    second = change(queue, 'claim', 'two', ids[1:], 'frontend')
    assert second['token'] + '.claim' in written
    assert not [n for n in written if n.startswith(first['token'])]
    assert (queue.runtime / 'locks' / (first['token'] + '.release')).is_file()
    # a missing file comes back on the next write; a damaged one on repair
    (queue.runtime / 'locks' / (first['token'] + '.release')).unlink()
    (queue.runtime / 'locks' / (first['token'] + '.claim')).write_text('damaged', encoding='utf8')
    change(queue, 'amend', ids[:1], 'priority', None, None, None, 1)
    assert (queue.runtime / 'locks' / (first['token'] + '.release')).is_file()
    assert cli(queue, 'repair').returncode == 0
    assert json.loads((queue.runtime / 'locks' / (first['token'] + '.claim')).read_text(encoding='utf8'))['token'] == first['token']


def test_views_interrupted_before_the_manifest_are_written_again(queue, monkeypatch):
    ids = change(queue, 'add', [task('a')])
    real = module.atomic

    def broken(path, text):
        if Path(path).suffix == '.claim':
            raise OSError('disk')
        real(path, text)
    monkeypatch.setattr(module, 'atomic', broken)
    with pytest.raises(OSError):
        change(queue, 'claim', 'one', ids, 'frontend')
    monkeypatch.setattr(module, 'atomic', real)
    token = queue.load()['claims'][0]['token']
    change(queue, 'release', token, 'one', 'stop')
    assert (queue.runtime / 'locks' / (token + '.claim')).is_file()
    assert f'runtime/locks/{token}.claim' in finish_views(queue)


def test_metadata_lock_is_waited_for_when_asked(queue):
    import threading
    other = module.Queue(queue.home)
    held, free = threading.Event(), threading.Event()

    def holder():
        with other.mutex():
            held.set()
            free.wait(5)
    worker = threading.Thread(target=holder)
    worker.start()
    held.wait(5)
    with pytest.raises(ValueError, match='BUSY: queue metadata'):
        with queue.mutex():
            pass
    threading.Timer(0.5, free.set).start()
    queue.mutex_wait = 5
    with queue.mutex():
        pass
    worker.join()


def test_next_offers_only_claimable_rows_as_trains(queue):
    queue = checks_queue(queue, cloud_lane=['file:tests/design-system/checks/NAV.yaml'], hub_files=['file:src/hub'])
    fix = change(queue, 'add', [dict(task('fix', 'file:src/fix'), description='fix')])[0]
    rows = change(queue, 'add', [check_row('i1', 'INP'), check_row('i2', 'INP'), check_row('i3', 'INP', 'lint'), check_row('n1', 'NAV'),
                                 dict(check_row('w1', 'INP'), dependencies=[fix]), dict(task('h'), role='human', resources=[]),
                                 dict(task('p1', 'file:src/page'), priority=3), dict(task('p2', 'file:src/page'), resources=['file:src/page', 'file:src/hub'], priority=3),
                                 dict(task('p3'), resources=['file:src/other', 'file:src/hub'], priority=3), dict(task('be', 'file:src/be'), role='backend')])
    before = queue.load()
    answer = queue.next_work(before, ['frontend'], limit=9)
    assert answer['answer'] == 'FREE'
    trains = [t['tasks'] for t in answer['build']]
    assert trains[0] == [fix], 'the row that frees another comes first'
    assert [rows[0], rows[1]] in trains and [rows[2]] in trains, 'one file and one layer per check train'
    assert [rows[6], rows[7]] in trains and [rows[8]] in trains, 'same page together; a shared hub file alone does not join rows'
    offered = {i for t in trains for i in t}
    assert not offered & {rows[3], rows[4], rows[5], rows[9]}
    assert answer['skipped'] == {'left to the nightly cloud run': 1, 'waits on another open row': 1, 'for Markus': 1, 'needs role backend': 1}
    assert answer['most_wanted'][0]['id'] == fix.split('-')[0]
    # each offer can really be claimed, and is then no longer offered
    for train in answer['build']:
        if train['files'] and 'file:src/hub' in train['files'] and rows[8] in train['tasks']:
            continue
        change(queue, 'claim', 'run', train['tasks'], 'frontend') if train['tasks'] != [rows[2]] else None
    after = queue.next_work(queue.load(), ['frontend'], limit=9)
    assert after['answer'] == 'NOTHING' and after['build'] == []
    assert after['skipped']['its files are held by a live claim'] == 2
    assert queue.next_work(queue.load(), ['frontend', 'backend'])['build'][0]['tasks'] == [rows[9]]


def test_next_cli_writes_nothing_and_ignores_dead_claims(queue):
    queue = checks_queue(queue)
    ids = change(queue, 'add', [task('a')])
    claim = change(queue, 'claim', 'gone', ids, 'frontend')
    with queue.mutex():
        state = queue.load()
        state['claims'][0]['heartbeat'] -= 3600
        queue.save(state)
    before = (queue.home / 'QUEUE.md').read_bytes(), (queue.runtime / 'state.json').read_bytes()
    out = cli(queue, 'next')
    assert out.returncode == 0, out.stderr
    assert json.loads(out.stdout)['dead_claims'][0]['agent'] == 'gone'
    assert before == ((queue.home / 'QUEUE.md').read_bytes(), (queue.runtime / 'state.json').read_bytes())
    taken = cli(queue, 'claim', '--agent', 'new', '--tasks', *ids, '--no-browser')
    assert taken.returncode == 0, taken.stderr
    claims = queue.load()['claims']
    assert claims[0]['token'] == claim['token'] and claims[0]['fenced'] and claims[1]['agent'] == 'new'


def test_busy_names_who_holds_the_file(queue):
    ids = change(queue, 'add', [task('a'), task('b')])
    change(queue, 'claim', 'first', ids[:1], 'frontend')
    with pytest.raises(ValueError, match=r'BUSY.*file:src/a is held by first for WQ00001, last heartbeat 0 min ago'):
        change(queue, 'claim', 'second', ids[1:], 'frontend')


def test_part_of_a_claim_is_released_to_wait_on_a_row(queue):
    ids = change(queue, 'add', [task('a'), task('b'), task('c', 'file:src/b'), task('fix', 'file:src/fix')])
    claim = change(queue, 'claim', 'run', ids[:3], 'frontend')
    result = change(queue, 'release', claim['token'], 'run', 'fails on the current system', False, [ids[2]], [ids[3]])
    assert result['still_held'] == ids[:2] and result['waits_on'] == [ids[3]]
    state = queue.load()
    by_id = {t['id']: t for t in state['tasks']}
    assert by_id[ids[2]]['state'] == 'Ready' and by_id[ids[2]]['dependencies'] == [ids[3]]
    assert by_id[ids[0]]['state'] == 'In progress' and state['claims'][0]['resources'] == ['file:src/a']
    with pytest.raises(ValueError, match='not eligible'):
        change(queue, 'claim', 'two', [ids[2]], 'frontend')
    with pytest.raises(ValueError, match='of this claim'):
        change(queue, 'release', claim['token'], 'run', 'x', False, [ids[2]])
    with pytest.raises(ValueError, match='never becomes Done'):
        change(queue, 'release', claim['token'], 'run', 'x', False, [ids[0]], ['WQ99999'])
    change(queue, 'claim', 'fixer', [ids[3]], 'frontend')
    with pytest.raises(ValueError, match='cycle'):
        change(queue, 'release', queue.load()['claims'][1]['token'], 'fixer', 'x', False, None, [ids[2]])


def test_second_hand_back_for_the_same_reason_holds_the_row(queue):
    ids = change(queue, 'add', [task('a')])
    notes = ['Blocked: the export service on port 8080 refuses the login (run Opus-04-20261213)', 'Needs a decision on column order',
             'Blocked: the export service on port 9090 refuses the login (run Opus-19-20261214)']
    for number, note in enumerate(notes):
        claim = change(queue, 'claim', f'run{number}', ids, 'frontend')
        result = change(queue, 'release', claim['token'], f'run{number}', note)
        assert result['on_hold'] == (ids if number == 2 else [])
    held = queue.load()['tasks'][0]
    assert held['state'] == 'Waiting' and held['hold']['reason'] == notes[2]
    assert queue.audit(queue.load())['on_hold'][0]['id'] == ids[0][:7]
    assert queue.next_work(queue.load(), ['frontend'])['answer'] == 'NOTHING'
    change(queue, 'transition', ids, 'Ready', 'the service login works again', (), 'planner')
    assert 'hold' not in queue.load()['tasks'][0]
    assert queue.next_work(queue.load(), ['frontend'])['answer'] == 'FREE'


def test_stopped_runs_never_put_a_row_on_hold(queue):
    ids = change(queue, 'add', [task('a')])
    for number in range(3):
        claim = change(queue, 'claim', f'run{number}', ids, 'frontend')
        change(queue, 'release', claim['token'], f'run{number}', 'credit stop: opus 10:15, no edits kept')
    assert queue.load()['tasks'][0]['state'] == 'Ready'


def staged_by_builder(queue, monkeypatch):
    queue = checks_queue(queue)
    monkeypatch.setenv('HOME', str(queue.root / 'rcw-builder'))
    ids = change(queue, 'add', [task('a')])
    claim = change(queue, 'claim', 'builder', ids, 'frontend')
    proposal = queue.home / 'reports/builder/proposal/src'
    proposal.mkdir(parents=True)
    (proposal / 'a').write_text('proposal', encoding='utf8')
    checked_stage(queue, claim['token'], 'builder', str(proposal.parent))
    return queue, ids, claim


def test_staged_work_is_offered_to_another_session_and_survives_a_hand_back(queue, monkeypatch):
    queue, ids, claim = staged_by_builder(queue, monkeypatch)
    own = queue.next_work(queue.load(), ['frontend'])
    assert own['answer'] == 'NOTHING' and own['skipped'] == {'staged by this session; another run checks it': 1}
    monkeypatch.setenv('HOME', str(queue.root / 'rcw-checker'))
    offer = queue.next_work(queue.load(), ['frontend'])
    assert offer['answer'] == 'VERIFY' and offer['verify'][0]['proposal'] == claim['token']
    review = change(queue, 'claim', 'checker', ids, 'integrator')
    change(queue, 'release', review['token'], 'checker', 'Verify passed; laptop went offline before apply')
    assert queue.load()['tasks'][0]['state'] == 'Waiting', 'staged work is not sent back to be built again'
    assert queue.next_work(queue.load(), ['frontend'])['answer'] == 'VERIFY'
    review = change(queue, 'claim', 'checker2', ids, 'integrator')
    assert queue.verify(review['token'], 'checker2', claim['token'])['passed']
    change(queue, 'apply', review['token'], 'checker2', claim['token'], 'criteria checked')
    assert queue.load()['tasks'][0]['state'] == 'Done'


def test_staged_work_that_cannot_apply_is_listed_for_rebuild(queue, monkeypatch):
    queue, ids, claim = staged_by_builder(queue, monkeypatch)
    monkeypatch.setenv('HOME', str(queue.root / 'rcw-checker'))
    (queue.root / 'src/a').write_text('moved on', encoding='utf8')
    answer = queue.next_work(queue.load(), ['frontend'])
    assert answer['answer'] == 'REBUILD' and answer['rebuild'][0]['reason'] == 'src/a changed since it was staged'
    review = change(queue, 'claim', 'checker', ids, 'integrator')
    change(queue, 'release', review['token'], 'checker', 'Review found a fault in line 3', False, None, None, True)
    assert queue.load()['tasks'][0]['state'] == 'Ready'


def test_failed_verification_is_listed_for_rebuild(queue, monkeypatch):
    queue, ids, claim = staged_by_builder(queue, monkeypatch)
    monkeypatch.setenv('HOME', str(queue.root / 'rcw-checker'))
    monkeypatch.setattr(module.Queue, 'isolated_checks', lambda self, outputs, retired=(): (self.root, [dict(command=['x'], exit=1)]))
    review = change(queue, 'claim', 'checker', ids, 'integrator')
    assert not queue.verify(review['token'], 'checker', claim['token'])['passed']
    assert queue.next_work(queue.load(), ['frontend'])['rebuild'][0]['reason'] == 'its verification failed'


def test_subset_stage_can_make_dropped_rows_wait(queue):
    ids = change(queue, 'add', [task('a'), task('b', 'file:src/b'), task('fix', 'file:src/fix')])
    claim = change(queue, 'claim', 'worker', ids[:2], 'frontend')
    proposal = queue.home / 'reports/worker/proposal/src'
    proposal.mkdir(parents=True)
    (proposal / 'a').write_text('proposal', encoding='utf8')
    assert queue.precheck(claim['token'], 'worker', str(proposal.parent))['passed']
    with pytest.raises(ValueError, match='--drop'):
        change(queue, 'stage', claim['token'], 'worker', str(proposal.parent), None, None, None, None, [ids[2]])
    change(queue, 'stage', claim['token'], 'worker', str(proposal.parent), None, ids[:1], [ids[1]], 'check fails', [ids[2]])
    by_id = {t['id']: t for t in queue.load()['tasks']}
    assert by_id[ids[1]]['state'] == 'Ready' and by_id[ids[1]]['dependencies'] == [ids[2]]
    assert by_id[ids[0]]['state'] == 'Waiting'


@pytest.mark.parametrize('observation', ['Rendered 5 Dec 2026: the header showed no title', None, dict(path='/library')])
def test_a_row_with_a_free_text_observation_can_be_claimed(queue, monkeypatch, observation):
    ids = change(queue, 'add', [dict(task('a'), observation=observation)])
    record = queue.load()['tasks'][0]
    assert queue.task_needs_browser(record) is isinstance(observation, dict)
    asked = []
    monkeypatch.setattr(module.Queue, 'preflight', lambda self, state=None, ids=None, role=None, extra_resources=(), **k: (asked.append(self.task_needs_browser(state['tasks'][0])), dict(passed=True, ok=True, checks=[], failures=[]))[1])
    change(queue, 'claim', 'run', ids, 'frontend')
    assert queue.load()['tasks'][0]['state'] == 'In progress'


def test_next_can_put_unblockers_first_and_checks_last(queue):
    queue = checks_queue(queue)
    rows = [check_row('i1', 'INP'), dict(task('low', 'file:src/low'), priority=1), dict(task('fix', 'file:src/fix'), priority=3)]
    ids = change(queue, 'add', rows)
    change(queue, 'add', [dict(task('w', 'file:src/w'), dependencies=[ids[2]])])
    change(queue, 'amend', ids[:1], 'urgent check', None, None, None, 0)
    plain = checks_queue(queue)
    assert [t['tasks'] for t in plain.next_work(plain.load(), ['frontend'], limit=9)['build']] == [[ids[0]], [ids[1]], [ids[2]]]
    ordered = checks_queue(queue, order='unblock-first')
    assert [t['tasks'] for t in ordered.next_work(ordered.load(), ['frontend'], limit=9)['build']] == [[ids[2]], [ids[1]], [ids[0]]]


def test_missing_browser_refusal_names_the_fix(queue, monkeypatch):
    ids = change(queue, 'add', [dict(task('a', 'file:src/a.html'), resources=['file:src/a.html'])])
    monkeypatch.setattr(module.Queue, '_probe_chromium', lambda self: (False, 'no browser'))
    assert queue.next_work(queue.load(), ['frontend'])['build'][0]['needs_browser'] is True
    with pytest.raises(ValueError, match='vm_browser.sh'):
        change(queue, 'claim', 'run', ids, 'frontend')
    assert queue.load()['claims'] == []


@pytest.mark.skipif(os.name == 'nt' or not shutil.which('xz'), reason='device VM script')
def test_vm_browser_unpacks_checks_and_refuses_a_damaged_archive(tmp_path):
    script = Path(module.__file__).with_name('vm_browser.sh')
    store, home, src = tmp_path / 'store', tmp_path / 'home', tmp_path / 'src/shell'
    for d in (store, home, src):
        d.mkdir(parents=True)
    (src / 'chrome-headless-shell').write_text('#!/bin/sh\necho Fake 1\n', encoding='utf8')
    (src / 'chrome-headless-shell').chmod(0o755)
    part = store / 'chromium-headless-shell.tar.xz.part00'
    subprocess.run(['tar', '-C', str(src.parent), '-cJf', str(part), 'shell'], check=True)
    (store / 'SHA256').write_text(hashlib.sha256(part.read_bytes()).hexdigest() + '\n', encoding='utf8')
    listing = tmp_path / 'browsers.json'
    listing.write_text(json.dumps(dict(browsers=[dict(name='chromium-headless-shell', revision='77')])), encoding='utf8')
    env = dict(os.environ, HOME=str(home), SN_BROWSER_STORE=str(store), SN_BROWSER_LIST=str(listing))
    for _ in range(2):
        out = subprocess.run(['bash', str(script)], env=env, capture_output=True, text=True)
        assert out.returncode == 0 and 'Fake 1' in out.stdout, out.stderr
    assert (home / '.cache/ms-playwright/chromium_headless_shell-77/chrome-headless-shell-linux64/chrome-headless-shell').is_file()
    part.write_bytes(part.read_bytes()[:-9])
    out = subprocess.run(['bash', str(script)], env=dict(env, HOME=str(tmp_path)), capture_output=True, text=True)
    assert out.returncode == 1 and 'damaged' in out.stderr


def test_commands_accept_the_short_task_number(queue):
    ids = change(queue, 'add', [task('a'), task('b', 'file:src/b')])
    assert cli(queue, 'claim', '--agent', 'run', '--tasks', 'WQ00001', '--no-browser').returncode == 0
    token = queue.load()['claims'][0]['token']
    out = cli(queue, 'release', '--agent', 'run', '--claim', token, '--tasks', 'WQ00001', '--wait-on', 'WQ00002', '--note', 'needs the fix first')
    assert out.returncode == 0, out.stderr
    assert queue.load()['tasks'][0]['dependencies'] == [ids[1]]
    assert cli(queue, 'claim', '--agent', 'run', '--tasks', 'WQ00009', '--no-browser').returncode != 0
