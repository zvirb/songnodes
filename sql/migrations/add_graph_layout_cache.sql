BEGIN;

CREATE TABLE IF NOT EXISTS graph_layout (
    track_id UUID NOT NULL,
    x REAL NOT NULL,
    y REAL NOT NULL,
    cluster_id INTEGER,
    layout_version TEXT NOT NULL,
    computed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (track_id, layout_version)
);

CREATE INDEX IF NOT EXISTS idx_graph_layout_version
    ON graph_layout (layout_version);

COMMIT;
