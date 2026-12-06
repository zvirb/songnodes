# Import 2026-12-06 design-system strip follow-ups

App work that follows the stripped, conflict-free design system settled in chat on Sun 6 Dec 2026 (Markus: "add the rest of the tasks to the queue").
records-1.json: SR1-SR5, SR7-SR10 (retired overlay, flags cell, settings back action, Motion and single-key preferences, icon row actions, tracklist text, stale content, references to the stripped system, app rule runner with a stack fixture).
records-2.json: SR6 Decision views, one task per page.
records-3.json: SR11, the full container rebuild and e2e run after all of the above; its dependencies are replaced with the real task ids before `add`.
Every task starts only once the stripped design system is on main and synced into frontend/src/styles/design-system (done in chat, not by a queue run, because queue runs may not write design-system/).
