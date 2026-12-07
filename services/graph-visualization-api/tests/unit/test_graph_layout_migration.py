"""Unit tests for the graph_layout cache migration up and down SQL files."""

import re
from pathlib import Path

MIGRATIONS_DIR = Path(__file__).resolve().parents[4] / "sql" / "migrations"
UP_MIGRATION = MIGRATIONS_DIR / "add_graph_layout_cache.sql"
DOWN_MIGRATION = MIGRATIONS_DIR / "add_graph_layout_cache.down.sql"


def _strip_sql_comments(sql_text: str) -> str:
    """Remove SQL line and block comments while preserving quoted literals."""
    out: list[str] = []
    i = 0
    n = len(sql_text)
    in_single = False
    in_double = False

    while i < n:
        ch = sql_text[i]
        nxt = sql_text[i + 1] if i + 1 < n else ""

        if in_single:
            out.append(ch)
            if ch == "'" and nxt == "'":
                out.append(nxt)
                i += 2
                continue
            if ch == "'":
                in_single = False
            i += 1
            continue

        if in_double:
            out.append(ch)
            if ch == '"' and nxt == '"':
                out.append(nxt)
                i += 2
                continue
            if ch == '"':
                in_double = False
            i += 1
            continue

        if ch == "-" and nxt == "-":
            while i < n and sql_text[i] != "\n":
                i += 1
            continue

        if ch == "/" and nxt == "*":
            i += 2
            depth = 1
            while i < n and depth > 0:
                if sql_text[i] == "/" and i + 1 < n and sql_text[i + 1] == "*":
                    depth += 1
                    i += 2
                elif sql_text[i] == "*" and i + 1 < n and sql_text[i + 1] == "/":
                    depth -= 1
                    i += 2
                else:
                    i += 1
            assert depth == 0, "Unterminated SQL block comment"
            out.append(" ")
            continue

        if ch == "'":
            in_single = True
        elif ch == '"':
            in_double = True

        out.append(ch)
        i += 1

    assert not in_single, "Unterminated single-quoted SQL string"
    assert not in_double, "Unterminated double-quoted SQL identifier"
    return "".join(out)


def _split_sql_statements(sql_text: str) -> list[str]:
    """Split comment-free SQL into semicolon-terminated statements and validate parens."""
    cleaned = _strip_sql_comments(sql_text)
    statements: list[str] = []
    current: list[str] = []
    depth = 0
    in_single = False
    in_double = False
    i = 0
    n = len(cleaned)

    while i < n:
        ch = cleaned[i]
        nxt = cleaned[i + 1] if i + 1 < n else ""

        if in_single:
            current.append(ch)
            if ch == "'" and nxt == "'":
                current.append(nxt)
                i += 2
                continue
            if ch == "'":
                in_single = False
            i += 1
            continue

        if in_double:
            current.append(ch)
            if ch == '"' and nxt == '"':
                current.append(nxt)
                i += 2
                continue
            if ch == '"':
                in_double = False
            i += 1
            continue

        if ch == "'":
            in_single = True
        elif ch == '"':
            in_double = True
        elif ch == "(":
            depth += 1
        elif ch == ")":
            depth -= 1
            assert depth >= 0, "Unmatched closing parenthesis in SQL"
        elif ch == ";" and depth == 0:
            stmt = "".join(current).strip()
            if stmt:
                statements.append(stmt)
            current = []
            i += 1
            continue

        current.append(ch)
        i += 1

    assert depth == 0, "Unclosed opening parenthesis in SQL"
    trailing = "".join(current).strip()
    assert not trailing, f"Unterminated trailing SQL statement: {trailing!r}"
    return statements


def _split_top_level_csv(body: str) -> list[str]:
    """Split a CREATE TABLE body on top-level commas."""
    items: list[str] = []
    current: list[str] = []
    depth = 0
    in_single = False

    for ch in body:
        if in_single:
            current.append(ch)
            if ch == "'":
                in_single = False
            continue
        if ch == "'":
            in_single = True
        elif ch == "(":
            depth += 1
        elif ch == ")":
            depth -= 1
        elif ch == "," and depth == 0:
            item = "".join(current).strip()
            if item:
                items.append(item)
            current = []
            continue
        current.append(ch)

    tail = "".join(current).strip()
    if tail:
        items.append(tail)
    return items


def _parse_table_definition(stmt: str) -> tuple[dict[str, str], list[str]]:
    """Extract column definitions and table constraints from CREATE TABLE."""
    match = re.match(
        r"^CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS\s+graph_layout\s*\((.*)\)$",
        stmt,
        flags=re.IGNORECASE | re.DOTALL,
    )
    assert match is not None, f"Expected idempotent CREATE TABLE IF NOT EXISTS graph_layout, got: {stmt}"
    columns: dict[str, str] = {}
    constraints: list[str] = []
    for entry in _split_top_level_csv(match.group(1)):
        normalized = " ".join(entry.split())
        if re.match(r"^(?:PRIMARY\s+KEY|UNIQUE|CHECK|FOREIGN\s+KEY|CONSTRAINT)\b", normalized, flags=re.IGNORECASE):
            constraints.append(normalized)
        else:
            col_name, col_spec = normalized.split(None, 1)
            columns[col_name.lower()] = col_spec
    return columns, constraints


def test_migration_files_exist_and_are_non_empty() -> None:
    assert UP_MIGRATION.is_file(), f"Missing up migration: {UP_MIGRATION}"
    assert DOWN_MIGRATION.is_file(), f"Missing down migration: {DOWN_MIGRATION}"
    assert UP_MIGRATION.read_text(encoding="utf-8").strip()
    assert DOWN_MIGRATION.read_text(encoding="utf-8").strip()


def test_up_migration_parses_is_idempotent_and_has_no_drop() -> None:
    raw = UP_MIGRATION.read_text(encoding="utf-8")
    statements = _split_sql_statements(raw)
    assert statements, "Up migration produced no SQL statements"

    assert not re.search(r"\bDROP\b", raw, flags=re.IGNORECASE), "Up migration must not contain DROP"

    ddl_statements = [s for s in statements if s.upper() not in {"BEGIN", "COMMIT"}]
    if statements[0].upper() == "BEGIN" or statements[-1].upper() == "COMMIT":
        assert statements[0].upper() == "BEGIN" and statements[-1].upper() == "COMMIT"

    create_table_stmts = [s for s in ddl_statements if re.match(r"^CREATE\s+TABLE\b", s, flags=re.IGNORECASE)]
    create_index_stmts = [s for s in ddl_statements if re.match(r"^CREATE\s+(?:UNIQUE\s+)?INDEX\b", s, flags=re.IGNORECASE)]
    assert len(create_table_stmts) == 1
    assert len(create_index_stmts) == 1
    assert len(ddl_statements) == 2, f"Unexpected statements in up migration: {ddl_statements}"

    columns, constraints = _parse_table_definition(create_table_stmts[0])
    assert set(columns) == {
        "track_id",
        "x",
        "y",
        "cluster_id",
        "layout_version",
        "computed_at",
    }
    assert re.search(r"\buuid\b", columns["track_id"], flags=re.IGNORECASE)
    assert re.search(r"\breal\b", columns["x"], flags=re.IGNORECASE)
    assert re.search(r"\breal\b", columns["y"], flags=re.IGNORECASE)
    assert re.search(r"\b(?:int|integer)\b", columns["cluster_id"], flags=re.IGNORECASE)
    assert re.search(r"\btext\b", columns["layout_version"], flags=re.IGNORECASE)
    assert re.search(r"\btimestamptz\b", columns["computed_at"], flags=re.IGNORECASE)

    assert any(
        re.match(r"^PRIMARY\s+KEY\s*\(\s*track_id\s*,\s*layout_version\s*\)$", c, flags=re.IGNORECASE)
        for c in constraints
    ), f"Missing PRIMARY KEY (track_id, layout_version) in constraints: {constraints}"

    index_match = re.match(
        r"^CREATE\s+INDEX\s+IF\s+NOT\s+EXISTS\s+([a-zA-Z_][a-zA-Z0-9_]*)\s+ON\s+graph_layout\s*\(\s*layout_version\s*\)$",
        " ".join(create_index_stmts[0].split()),
        flags=re.IGNORECASE,
    )
    assert index_match is not None, f"Unexpected index DDL: {create_index_stmts[0]}"


def test_down_migration_parses_and_is_idempotent() -> None:
    raw = DOWN_MIGRATION.read_text(encoding="utf-8")
    statements = _split_sql_statements(raw)
    assert statements, "Down migration produced no SQL statements"

    ddl_statements = [s for s in statements if s.upper() not in {"BEGIN", "COMMIT"}]
    if statements[0].upper() == "BEGIN" or statements[-1].upper() == "COMMIT":
        assert statements[0].upper() == "BEGIN" and statements[-1].upper() == "COMMIT"

    assert len(ddl_statements) == 2, f"Unexpected statements in down migration: {ddl_statements}"

    up_statements = _split_sql_statements(UP_MIGRATION.read_text(encoding="utf-8"))
    up_index_stmt = next(s for s in up_statements if re.match(r"^CREATE\s+INDEX\b", s, flags=re.IGNORECASE))
    up_index_name = re.search(
        r"CREATE\s+INDEX\s+IF\s+NOT\s+EXISTS\s+([a-zA-Z_][a-zA-Z0-9_]*)",
        up_index_stmt,
        flags=re.IGNORECASE,
    ).group(1)

    drop_index = " ".join(ddl_statements[0].split())
    drop_table = " ".join(ddl_statements[1].split())
    assert re.fullmatch(
        rf"DROP\s+INDEX\s+IF\s+EXISTS\s+{re.escape(up_index_name)}",
        drop_index,
        flags=re.IGNORECASE,
    ), f"Down migration must drop index {up_index_name} with IF EXISTS, got: {drop_index}"
    assert re.fullmatch(
        r"DROP\s+TABLE\s+IF\s+EXISTS\s+graph_layout",
        drop_table,
        flags=re.IGNORECASE,
    ), f"Down migration must drop graph_layout with IF EXISTS, got: {drop_table}"
