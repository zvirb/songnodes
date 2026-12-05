# IR1: start the stack and run the checks the 5 Dec interface review could not

Asked for by Markus in chat, Sat 5 Dec 2026 ("ask antigravity to run the tests you could not"). Not a queue task: do not claim, stage or apply anything in plan/agent-queue. Read AGENTS.md first.

## Why
The interface review of 5 Dec 2026 (STATUS.md slot IR) ran in a cloud copy with no backend. These checks need a tuf-boi shell that reaches Docker.

## Steps (stop at the first step that fails twice and write the failure down)
1. Start Docker Desktop if it is not running. From the repo root run `bash scripts/start-dev.sh` (rebuild from the current checkout). Then bring up the frontend so that http://127.0.0.1:3006 answers (the Compose frontend service, or `cd frontend && npm run dev -- --host 127.0.0.1`). Leave everything running when you finish: Claude will test in the browser afterwards.
2. Record `docker compose -f compose.dev.yaml ps` (service, state, health) and the HTTP status of http://127.0.0.1:3006/, http://127.0.0.1:8082/health and http://127.0.0.1:8084/health.
3. Run and record the exit code and last 20 lines of each:
   - `cd frontend && python3 ../scripts/check_design_system.py --check`
   - `bash scripts/sync-design-system.sh --check` (it has CRLF line endings in this checkout; if bash refuses it, say so and run it through `tr -d '\r'` without changing the file)
   - `python3 plan/agent-queue/tools/queue.py audit`
   - `cd frontend && npm run type-check && npm run lint && npm run test:unit`
4. Run the end-to-end specs against the running stack: `scripts/e2e-docker.sh --project=chromium design-rules all-pages routes.smoke shell accessibility` (or the same specs with `PLAYWRIGHT_BASE_URL=http://127.0.0.1:3006 npx playwright test ... --project=chromium`). Record passed, failed, and each failing test title with its first error line.
5. Write everything to `tests/e2e-runs/interface-review-20261205/ANTIGRAVITY-REPORT.md`: first line = outcome and whether the stack is up at 127.0.0.1:3006; then one numbered item per step with the real output. A check that was not run is written "not run", never "passed".

## Limits
- Fix nothing. No source edits, no commits, no push, merge or deploy.
- Keep data: never `down -v`, `volume rm`, prune or a database reset. No `.env` edits.
- Delete nothing: a file that must go is moved to `_to_delete/`.
- E:\musicLibrary is read only. Never touch Beatport.
- Do not ask Markus questions.
