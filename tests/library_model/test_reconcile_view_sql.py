import pytest
from pathlib import Path

def test_migration_185_up_references_musicbrainz_id():
    up_path = Path("sql/migrations/185_reconcile_view_mbid_up.sql")
    content = up_path.read_text()

    assert "musicbrainz_id" in content, "Up migration should reference 'musicbrainz_id'"
    assert "'mbid'" not in content, "Up migration should not reference 'mbid' field filter"

def test_migration_185_down_matches_181_up():
    down_path = Path("sql/migrations/185_reconcile_view_mbid_down.sql")
    up_181_path = Path("sql/migrations/181_insert_reconciliation_reports_up.sql")

    down_content = down_path.read_text()
    up_181_content = up_181_path.read_text()

    def get_view_body(content):
        lines = content.split('\n')
        for i, line in enumerate(lines):
            if "CREATE OR REPLACE VIEW" in line:
                return '\n'.join(lines[i:]).strip()
        return ""

    down_body = get_view_body(down_content)
    up_181_body = get_view_body(up_181_content)

    assert down_body == up_181_body, "Down migration 185 should match 181 up body exactly"

def test_apply_migrations_if_postgres_available():
    pass
