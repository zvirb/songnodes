# SongNodes queue run guide

Run `python -X utf8 plan/agent-queue/tools/queue.py COMMAND` from the repo root.
Read AGENTS.md, GOVERNANCE.md, the task/dependencies and recent local status first.

## Store: the queue database (Q026, since 2026-11-21)

1. Source of truth on main: `plan/agent-queue/qdb/queue.db`, while `qdb/queue-db.json` says `"mode": "authoritative"` and `"branch": "main"`. Only tools/queue.py writes it (inside the .mutex, on a private temp copy renamed over the shared file).
2. QUEUE.md and `.runtime/<branch-hash>/state.json` are generated views, rewritten by the tool after every change. Never edit them, queue.db or queue-db.json by hand.
3. Read tasks with qdb.py from the Queue Monitor folder (D:\beanAlliance\beanAllianceOne\build\queue-monitor\docker\standalone\qdb.py; device VM: `$HOME/mnt/beanAlliance/beanAllianceOne/build/queue-monitor/docker/standalone/qdb.py`), never by reading the 1 MB QUEUE.md table: `qdb.py ready plan/agent-queue --band`, `qdb.py show plan/agent-queue ID`, `qdb.py info plan/agent-queue`. Device VM: `export QDB_TMP=/tmp` first. Change state only with queue.py commands.
4. Other branches and worktrees keep the older store described below (QUEUE.md catalog plus branch-local state.json).
5. If the tool refuses with "state.json changed outside the queue database", stop and report it. The operator adopts the file with `qdb-import` or returns to the older store with `qdb-import --state shadow` (nothing is lost: state.json is a full mirror). Return to the database with `qdb-import --state authoritative`, which flips only when the regenerated views are byte-identical.

## Git and restart safety

QUEUE.md is the portable catalog of tasks and terminal evidence; its baseline states
are not a live monitor. Current execution state is authoritative only in ignored
`.runtime/<branch-hash>/state.json`. Logs, leases, snapshots, pending verification,
markers and rollback journals replay from that state. New branches inherit task
records but no claims. Returning to the original branch restores its local run.
Separate worktrees have separate runtimes. Branch renames require explicit operator
reconciliation. Never switch a worker checkout mid-run; use isolated worktrees.

Commit documentation, configuration, tools, task catalog and immutable audit input.
Ignore rules exclude runtime state and raw proposals. Before committing run
`git-check`; it also detects force-added local artifacts and active catalog owners.
The root STATUS.md is a bootstrap index; live append-only history is local.
This is cooperative local-filesystem locking, not authentication or a sandbox.
Network shares and independent copies of the queue are unsupported.

## Commands

```text
next [--role frontend,e2e] [--limit 3] [--session SESSION_ID]   (read only, under 10 s: what this run can take now. answer VERIFY, FREE, REBUILD or NOTHING; build lists trains of tasks that share a file, best first, with frees, files and needs_browser; skipped says why the rest is not offered; Q049)
status --json
resolve shell
preflight [--tasks WQ00001 ...] [--role frontend|e2e] [--browser | --no-browser]   (JSON check of >=250 MB TMPDIR, >=512 MB repo root, and 15-min per-host cached Playwright Chromium; also enforced inside claim before writing any lock or claim; Q044)
claim --agent RUN --role frontend --tasks WQ00001 [--session SESSION_ID]
claim --agent RUN --claim TOKEN --add-paths file:PATH ... [--tasks WQ00001] [--session SESSION_ID]   (widen open claim in place under the same token, snapshotting new baselines and updating task resources; Q043)
heartbeat --agent RUN --claim TOKEN
held --agent RUN
release --agent RUN --claim TOKEN --note "Exact remainder" [--tasks WQ00001 ...] [--wait-on WQ00009 ...] [--rebuild]   (--tasks hands back part of a claim and keeps the rest; --wait-on makes the released tasks wait for those; a second hand-back for the same reason puts a task on hold; an integrator's release keeps staged work Waiting unless --rebuild; Q049)
precheck plan/agent-queue/reports/RUN/proposal --agent RUN --claim TOKEN   (also rejects CRLF in staged .sh/.py, POSIX-only cp -r/rm -rf/ln -s, and hard-coded /tmp/ without tempfile/TMPDIR; WQ03287)
stage plan/agent-queue/reports/RUN/proposal --agent RUN --claim TOKEN [--only WQ00001 ... --drop WQ00002 ... --note "Exact remainder for dropped tasks" --wait-on WQ00003] [--session SESSION_ID]   (subset stage keeps passing tasks and returns dropped tasks to Ready in one write; Q043)
   (retire a file, Q027, WQ03118: put reports/RUN/retire.json beside the proposal folder, a JSON list of owned repo paths; precheck and verify run without them, apply moves each into _to_delete/<same path> (-2, -3 on a clash) and journals it, rollback moves it back; the Git index is not touched)
claim --agent REVIEWER --role integrator --tasks WQ00001 [--session SESSION_ID]
verify --agent REVIEWER --claim REVIEW_TOKEN --proposal STAGE_TOKEN [--session SESSION_ID]
apply --agent REVIEWER --claim REVIEW_TOKEN --proposal STAGE_TOKEN --note "Independent criteria review and evidence" [--session SESSION_ID]
recover-apply --agent REVIEWER --claim REVIEW_TOKEN
rollback --agent REVIEWER --claim FOLLOWUP_TOKEN --proposal APPLIED_TOKEN
transition --agent RUN --tasks WQ00001 --state Ready --note "Blocker resolved"
transition --agent RUN --tasks WQ00001 --state Split --children WQ00002 WQ00003 --note "Precise split"
transition --agent RUN --tasks WQ00001 --state Retired --note "Replacement and rationale"   (a duplicate whose replacement owns the same paths: Split --children REPLACEMENT, Q040)
release-retired --agent RUN --resources file:PATH ... --note "Open task that owns it"   (lifts a retired-resource lock; logged, Q040)
amend --agent RUN --tasks WQ00001 --note "Reason" [--dependencies ... --criteria ... --set-criteria ... --description ... --priority N --resources ... --set-role ROLE]
complete --agent REVIEWER --tasks WQ00001 --note "Evidence: tests, report. Rollback: _archive/... Review: each criterion" [--session SESSION_ID]   (tooling tasks with no resources only, Q029; session-fenced against builder, Q042)
audit                       (read only: human lane, chat-only tasks, dead dependencies, tasks handed back twice; Q032)
export [DIR]                (Queue Monitor CSVs via tools/monitor_refresh.py; exit 3 when its two counts disagree; Q032)
rule --rule-id Q0nn --text "..." --source "date, who asked" [--supersedes Q0mm ...] [--partly-supersedes Q0mm ...]   (the only way to add a rule; writes GOVERNANCE.md, its Status column and the views in one write; Q033, Q037)
rule --rule-id Q0nn --status "Active | Active, partly superseded by Q0aa | Superseded by Q0aa" --note "Why"   (corrects a Status cell only; Q037)
rule --check                (exit 1 when QUEUE.md, state.json or CURRENT-RULES.md would change on a re-render; Q037)
defer --tasks WQ00001 --batch WQ00100 --note "Pending verification"
housekeep [--agent RUN]     (auto-releases active claims silent over stale_seconds = 1800 s / 30 min back to Ready with note 'stopped: no heartbeat', fencing the old token from heartbeat, stage, verify and apply; Q045)
break-stale --agent OPERATOR --abandoned RUN
validate
repair
git-check
qdb-import [--state authoritative|shadow]
```

Task numbers may be short (WQ00001). A command waits up to 60 s for another command's write (config.json `mutex_wait_seconds`).
A write takes about 10 s on the laptop drive: only changed view files are written. `repair` rewrites all of them and can
pass the 180 s call limit there, so run it only when a view file is damaged.
Browser in the device VM: `bash plan/agent-queue/tools/vm_browser.sh` once per session (about 15 s) unpacks headless Chromium
from .runtime/browsers to where Playwright looks. Run it before claiming a train that says needs_browser.

Mode is apply-verified since 2026-11-14 (Q014, D009; user: "always go ahead and apply").
A task is finished when an integrator (a run id different from the builder) has verified
and applied its staged proposal, recording Done. A moved baseline is rebuilt on the current
file and re-verified, never forced.

Device shell (Linux VM on tuf-boi): export TMPDIR=$HOME/snq-tmp && mkdir -p "$TMPDIR"
before every queue tool call (D046, 2026-12-05, supersedes the /tmp/snq-<user> line of D032; this line wins over any
scheduled-task prompt that names .runtime/sandboxes or /tmp: the mounted folder cannot delete temp files and precheck
there runs past the 180 s call limit; the VM's /tmp fills with earlier sessions' folders this session cannot remove).
$HOME is the session home on the VM's /sessions disk, outside mnt/. If it is short (df -h $HOME under 500 MB free),
stop and report it; never fall back to the mounted folder or /tmp. TypeScript 7 needs its Linux binary
frontend/node_modules/@typescript/typescript-linux-x64 (installed 2026-11-14, same version).
Each verify takes about 40 s; run one per shell call (calls stop at 180 s). The user's operator Git
commit/sync request is separate from worker permissions. No deployment, DB action,
provider edit, push, merge or automatic worker/schedule is enabled.

## Worker prompt

Read the current rules in plan/agent-queue/CURRENT-RULES.md (generated; every rule not fully superseded, with its status). GOVERNANCE.md is the full permanent record and precedence order (Q037). For the decisions behind your task run `python3 -X utf8 plan/agent-queue/tools/decisions.py --task <WQ id>` from the repo root: it prints only the entries naming the task's paths, D-ids or rules (DECISIONS.md is about 24,500 words, most of it unrelated to any one task). Read DECISIONS.md whole only as the planner, or when the tool prints nothing and the task depends on a past decision.

Write every note, STATUS slot, report and summary of work done by Q021 (i-have-adhd write-up style): outcome and next action for Markus first, what now works in concrete terms, numbered items, state of each, no preamble or recap.

Read current governing files and applicable design-system cards. Pick with
`next` (Q049): a VERIFY offer first, as integrator; else claim the first build train whole and finish it in one
visit. Reproduce the observation before editing:
audit observations may be false positives or share a root cause. Resolve every
output/build unit and claim with a unique run ID. BUSY is prompt and retryable;
never edit after partial acquisition. Folder locks exclude descendants; independent
files can run concurrently. Claims snapshot baselines and shared-source versions.
Use an isolated worktree; preserve unrelated dirty files. Heartbeat every 10 minutes (`housekeep` auto-releases any claim silent over 1800 s / 30 min back to Ready with note `stopped: no heartbeat` and fences the old token so it can no longer heartbeat, stage, verify or apply; Q045).
Write complete proposals under reports/RUN/proposal using repository-relative paths.
Run `precheck` on the proposal until it passes (exit 0); `stage` refuses proposals that
were not prechecked, failed, or changed afterwards. Do not stop after writing a proposal.
Test only in isolated copies (precheck, a temp worktree), never by editing the live tree.
Stage copies immutable evidence and returns tasks to Waiting. Record actual tests,
git rollback reference and exact remainder. Two failed fix attempts stop the run.
Never describe a staged result as applied or deployed.
Credit stop (Q030): a 429, quota or credit error ends the build. Discard the worktree changes, release every held claim with
`release --note "credit stop: <tool> <HH:MM>, no edits kept"`, claim nothing more this run.
Route changes (Q031): before `stage`, render the changed route from the isolated copy at 390 px and 1440 px and run lint.
- tuf-boi shell with Docker (Claude Code CLI, Antigravity, Codex, Markus): `scripts/e2e-docker.sh --project=chromium <spec for the route>`
  against the dev stack (scripts/start-dev.sh), keeping the 390 px and 1440 px screenshots it writes.
- Device VM (scheduled Claude runs): from the isolated copy's frontend folder start `npx vite --host 127.0.0.1 --port 5173`
  in the background, then `npx playwright screenshot --viewport-size=390,844 http://127.0.0.1:5173/<route> shot-390.png`
  and the same with `--viewport-size=1440,900` and `shot-1440.png`.
- Lint: `cd frontend && npm run lint` (oxlint) on the changed files.
Name the screenshot paths and the lint result in the stage note. If the browser cannot start, write the check "not run" and release
the task with the start-up error as its remainder; never stage it.

## Integrator prompt

Read the current rules in plan/agent-queue/CURRENT-RULES.md (generated; every rule not fully superseded, with its status). GOVERNANCE.md is the full permanent record and precedence order (Q037). For the decisions behind your task run `python3 -X utf8 plan/agent-queue/tools/decisions.py --task <WQ id>` from the repo root: it prints only the entries naming the task's paths, D-ids or rules (DECISIONS.md is about 24,500 words, most of it unrelated to any one task). Read DECISIONS.md whole only as the planner, or when the tool prints nothing and the task depends on a past decision.

Write every note, STATUS slot, report and summary of work done by Q021 (i-have-adhd write-up style): outcome and next action for Markus first, what now works in concrete terms, numbered items, state of each, no preamble or recap.

Claim staged Waiting tasks as integrator, with a run id AND session id different from the one that staged them: `claim --role integrator`, `verify`, `apply` and `complete` refuse when the integrator's session id equals the stager's/builder's (`rcw-` basename of `$HOME` in the device VM, else explicit `--session`, never hostname or parent PID; missing session id logged `unfenced`; Q026, Q042). Verify uses an isolated Git snapshot of
(Q022, Q024: when Codex has credits, also run a read-only Codex CLI review of the proposal's worktree against the task criteria and record it in the apply note; never wait for it. Codex never stages or applies.)
configured inputs with the proposed outputs overlaid. Existing frontend dependencies
are linked for read access; checks must not change dependency installations. Checks
run outside the metadata mutex and ownership is rechecked afterwards. Setup/test
failures retain proposals and command results and return tasks to Waiting.

Apply, if authorized, requires passed checks, unchanged baselines/shared sources,
exact verified outputs, a reviewer different from the builder and explicit criteria
review. It checks the short _apply/_shared window, saves backups and a durable
journal before writing, then records Done with evidence. It never deploys. Recovered
tokens cannot apply. Interrupted finalization replays recover-apply idempotently.
Partial promotion must be rolled back under a current authorized claim; external
changes cause refusal. Rollback preserves prior Done history: create a linked
follow-up claim first. Completed evidence is portable; rollback bytes remain local.
Git commits provide the long-term rollback point after sync.

## Planner prompt

Read the current rules in plan/agent-queue/CURRENT-RULES.md (generated; every rule not fully superseded, with its status). GOVERNANCE.md is the full permanent record and precedence order (Q037). For the decisions behind your task run `python3 -X utf8 plan/agent-queue/tools/decisions.py --task <WQ id>` from the repo root: it prints only the entries naming the task's paths, D-ids or rules (DECISIONS.md is about 24,500 words, most of it unrelated to any one task). Read DECISIONS.md whole only as the planner, or when the tool prints nothing and the task depends on a past decision.

Write every note, STATUS slot, report and summary of work done by Q021 (i-have-adhd write-up style): outcome and next action for Markus first, what now works in concrete terms, numbered items, state of each, no preamble or recap.

Run `audit` first: its human and chat_only lists go under For Markus, dead_dependencies get an `amend`, handed_back_twice is re-filed under Q019 (Q032). Validate task states, locks, markers and evidence. Show stale ownership separately
(Q023: when adding or reshaping tasks, group same-rule findings into one root-cause task, note which check tasks to claim together, plan one container rebuild per wave, split anything over the ~400-line budget and use `amend` for open tasks. Roles `e2e` and `backend` go to any run with a tuf-boi shell that reaches Docker and pytest (Q024). Paths in config.json `role_writable` (services/graph-visualization-api, pipeline, sql) belong to role `backend` only (Q028).)
from task state. Run `housekeep --agent PLANNER` to auto-release any active claim silent for more than `stale_seconds` (1800 s / 30 minutes) back to `Ready` with note `stopped: no heartbeat` (partly superseding Q005's operator-attestation requirement once a claim has gone silent past 30 minutes; Q045); `break-stale --abandoned RUN` remains available for named-run recovery. Both retain history and fence the old token so it cannot heartbeat, stage, verify or apply. Repair regenerates interrupted derived views. Pending
integration journals require recovery or rollback under a current authorized claim.
Terminal tasks never reopen. Retirement protects resources; splitting requires
existing child IDs. Deferred checks need a verification-task owner, whose completion
resolves the pending record before the affected task can return Ready. Add linked
follow-ups with `add records.json --agent RUN` (add, amend and transition refuse to run without --agent, WQ03113); origins deduplicate and IDs are immutable.

## Reproduction and checks

`tools/import_audit.py REPORT.json` preserves distinct route/rule/message/axe-target
observations and every display-matrix occurrence. reports/design-system-audit.json
is immutable evidence. Coverage gaps are separate verification tasks. The historical
dated tracker is untouched. BUILD-UNITS.csv documents the resolver configuration.

Device VM: `python3 -m pytest -o addopts= --noconftest tests/test_agent_queue.py` (the repo conftest imports docker; pytest via `pip3 install --user pytest`).

```sh
python -X utf8 -m pytest tests/test_agent_queue.py
python -X utf8 plan/agent-queue/tools/queue.py validate
python -X utf8 plan/agent-queue/tools/queue.py git-check
```

Before pushing follow AGENTS.md: fetch main, inspect deletions, update from main
and rerun checks. The queue supplies no exception to that protocol.

## Queue Monitor refresh (every run, last step)

The Queue Monitor is the Dashboard artifact https://claude.ai/artifact/3bm8Kqg3SPBuMD9WHiH24L (slug 150cc260-fb70-426a-9d83-3cbd4fd65f35). It is the current queue page. The older "SongNodes Work Queue" page (https://claude.ai/artifact/3LMop46JU62EFnuf1ZBmQB, from plan/work-queue-2026-10-30) is retired: do not refresh it and do not add tasks to that older system.

It reads four CSV files that nothing updates by itself. After your queue work is finished (and before you stop), refresh it:

1. From the repo root: `python3 -X utf8 plan/agent-queue/tools/monitor_refresh.py`. It reads the ignored runtime state read-only and writes queue_tasks.csv, events.csv, runs.csv and locks.csv to plan/agent-queue/monitor/ (ignored; derived data). It counts complete tasks two ways (task states and completed events) and exits 3 if they disagree: report that in your run note and still publish.
2. Stage the four files with the device stage tool, then `upload_asset` them to the monitor slug.
3. `db_write` op `update` on `datasets/tasks`, `datasets/events`, `datasets/runs` and `datasets/locks`: set `source.url` to the new `/_blob/...` url, pass `ifVersion` from `db_get`, and set `updated` (at, by) and `edit` (via claude, at). The tasks file is `queue_tasks.csv`.
4. Check by `db_get` of each dataset that `source.url` is the new blob, and compare the monitor's complete and open counts with the script's printed counts.
5. If a write is refused ("needs an editor"), do not retry. Note it in your run report under For Markus.

The refresh publishes nothing but those four datasets. Never write a design system version number into any queue row or task text; say "the current design system".

## Human lane (Q018)

Role `human` has no permissions. Never claim, stage or verify with `--role human`. Tasks with role `human` are questions or steps for Markus; list the open ones in your report under For Markus, do not answer or close them, and let anything that depends on them wait. Design questions for Markus go to him as a rendered options page; that page is human housekeeping, not a doc (docs/CATEGORIES.md, category H).
