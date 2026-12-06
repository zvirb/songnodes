FRESH1: Publish the fresh-start commit as a new zvirb/songnodes repo

Runner: Antigravity on tuf-boi (Windows shell in E:\songnodes with git and an authenticated gh CLI). Authorised by Markus in chat on Tue 1 Dec 2026 ("Rewrite all history, set current state as though it was a fresh repo", "New repo", "give this task to antigravity"; decision D042 in plan/agent-queue/DECISIONS.md). This brief is the only authorisation for the push and the repo changes below; it allows nothing else (no merge, no deploy, no containers, no .env, no other repos).

## Job
Replace the public repo zvirb/songnodes, whose history holds credentials, with a new repo whose only commit is the prepared local branch `fresh-main` (commit f0c23e4509af38fe3b4f7fe7b63bd69353533b48). Keep the old repo as a PRIVATE renamed copy; never delete it.

## Already done (do not redo)
- `fresh-main` exists locally: one root commit, 2,579 files, author Markus. A scan of its tree found none of the leaked values.
- Full old history saved at `_to_delete\KEEP-songnodes-full-history-20261201.bundle` (106 MB, verified complete). Never push, upload or share this file.

## Steps (stop at the first failure and report it; do not improvise)
1. Check: `git rev-parse fresh-main` prints f0c23e4509af38fe3b4f7fe7b63bd69353533b48 and `git rev-list --count fresh-main` prints 1. `git bundle verify _to_delete\KEEP-songnodes-full-history-20261201.bundle` ends with "complete history". If either fails, stop.
2. Check: `gh auth status` shows account zvirb with the `repo` scope. Write down (names only, never values) the repo's Actions secrets (`gh secret list -R zvirb/songnodes`), variables (`gh variable list -R zvirb/songnodes`) and branch protection for main (`gh api repos/zvirb/songnodes/branches/main/protection`, may 404). Save that list to `plan/agent-queue/reports/FRESH1/old-repo-settings.md`.
3. Rename and hide the old repo: `gh repo rename songnodes-old-history -R zvirb/songnodes --yes`, then `gh repo edit zvirb/songnodes-old-history --visibility private --accept-visibility-change-consequences`. Confirm with `gh repo view zvirb/songnodes-old-history --json visibility` = PRIVATE. Never run `gh repo delete`.
4. Create the new empty repo: `gh repo create zvirb/songnodes --public --description "Music data visualization and graph analysis platform"` (no README, licence or .gitignore, so it stays empty).
5. Push: `git push https://github.com/zvirb/songnodes.git fresh-main:main`. Plain push, not --force (the repo is empty). Push no other branch or tag.
6. Point the local checkout at it without touching working files: `git remote set-url origin https://github.com/zvirb/songnodes.git` (unchanged URL, run anyway), `git reset --soft fresh-main`, `git reset`, `git fetch --prune origin`, `git branch -u origin/main main`. Then `git log --oneline -1` shows f0c23e45 and `git status --short` lists only uncommitted work (expected: plan/agent-queue/DECISIONS.md and STATUS.md edits made after the snapshot, plus untracked folders). Never run `git checkout -- .`, `git clean` or `git reset --hard`.
7. Re-add, by name only, the Actions secrets and branch protection recorded in step 2: secrets need values Markus holds, so list them under "For Markus" rather than inventing values. Re-apply branch protection with `gh api` only if step 2 captured it.
8. Check the new repo: `gh repo view zvirb/songnodes --json visibility,defaultBranchRef` (PUBLIC, main); `gh api repos/zvirb/songnodes/commits?per_page=2` returns exactly one commit, f0c23e45. Watch the first workflow runs: `gh run list -R zvirb/songnodes -L 10`; record each workflow's result (passed / failed / not run). The Gitleaks job should pass now; if it fails, record its findings (file and rule only, never values).

## Report
Write `plan/agent-queue/reports/FRESH1/REPORT.md` and fill a STATUS.md slot `<!-- SLOT:FRESH1 BEGIN -->` ... `<!-- SLOT:FRESH1 END -->` (add it at the end if missing), following Q021: first line the outcome and the one next action for Markus; then numbered items with state (Done / Waiting on what); every check written passed / failed / not run. Include: old repo new name and visibility, new repo URL, pushed commit, workflow results, and "For Markus": secrets to re-enter, anything that failed. Never write any secret value anywhere.

## Stop conditions
- Any check in steps 1, 2 or 8 fails, or a command asks for a password or a browser login: stop, report, change nothing further.
- `gh repo rename` fails because the new name exists: stop and report; do not pick another name.
- Anything would delete a repo, branch, tag, file or the bundle: do not do it.
