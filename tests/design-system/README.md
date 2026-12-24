# SongNodes design-system rule checks (app repo)

Declarative YAML checks and app-side runners for rules in `design-system/rules/rules.yaml`.
Checks live here under `tests/design-system/checks/<FAMILY>.yaml` so queue runs can add and verify rule checks without writing into `design-system/`.

## Check layers

1. **`ds` (`design-system/tests/rule-checks.spec.ts`)**: Rendered component and pattern preview checks served from disk via `https://ds.test`.
   ```sh
   cd design-system/tests
   CHECKS=worked-examples npx playwright test rule-checks.spec.ts
   ```
2. **`app` (`tests/design-system/app-rule-checks.spec.ts`)**: Rendered application route checks against Vite + stack-shaped `/api/**` fixtures (`SN_APP_MODE=fixture`, default) or the running stack on `tuf-boi` (`SN_APP_MODE=live`).
   ```sh
   cd frontend
   CHECKS=worked-examples npx playwright test -c ../tests/design-system/playwright.app.config.ts
   ```
3. **`src` (`design-system/tests/rule_lint.py`)**: File and glob regex checks across `root: ds` or `root: app`.
   ```sh
   python -X utf8 design-system/tests/rule_lint.py --app . --only TYP-008
   ```
4. **`linter` (`tests/design-system/linter_checks.py` + `design-system/linters/check.py`)**: Static markup, CSS, script and copy lint checks citing canonical rule IDs.
   ```sh
   python -X utf8 tests/design-system/linter_checks.py design-system/components frontend/src --only WRT-006
   ```

## Coverage summary

```sh
python -X utf8 design-system/tests/coverage.py --app .
```
