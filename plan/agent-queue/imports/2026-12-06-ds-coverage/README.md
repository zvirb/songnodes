# Import 2026-12-06 design-system coverage

Markus in chat, Sun 6 Dec 2026: one queue row per test required for design-system rule coverage, plus one research row on how best to reach that coverage.
records-research.json: the research task (no dependency). records-rules.json: one task per automatable rule that design-system/tests/coverage.py lists without a check (2,823), each depending on the research task; the placeholder "RESEARCH" in `dependencies` is replaced with the research task's id before `add`.
