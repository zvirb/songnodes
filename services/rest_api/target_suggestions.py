import logging
from typing import List, Dict, Any

logger = logging.getLogger(__name__)

INVALID_ARTISTS = {'unknown', 'unknown artist', 'various artists', 'va'}
INVALID_TITLES = {'', '?', 'id', 'id - id'}


def has_valid_attribution(artist, title) -> bool:
    """A suggestion needs a real artist and title (CLAUDE.md: no NULL or "Unknown Artist" in the product)."""
    artist = (artist or '').strip().lower()
    title = (title or '').strip().lower()
    return bool(artist) and artist not in INVALID_ARTISTS and title not in INVALID_TITLES


async def get_target_suggestions(pool, limit: int = 20) -> List[Dict[str, Any]]:

    query = """
    WITH melbourne_shows AS (
        SELECT pt.track_id, COUNT(DISTINCT p.id) as melbourne_show_count
        FROM silver_playlist_tracks pt
        JOIN silver_enriched_playlists p ON pt.playlist_id = p.id
        WHERE p.event_location ILIKE '%Melbourne%'
           OR p.event_name ILIKE '%Melbourne%'
        GROUP BY pt.track_id
    ),
    edge_density AS (
        SELECT from_track_id as track_id, COUNT(*) as edge_count
        FROM silver_track_transitions
        GROUP BY from_track_id
    ),
    existing_targets AS (
        SELECT lower(trim(title)) as title, lower(trim(artist)) as artist
        FROM target_tracks
    )
    SELECT
        t.id,
        t.track_title as title,
        t.artist_name as artist,
        t.genre as genres,
        t.key as camelot_key,
        COALESCE(ms.melbourne_show_count, 0) as melbourne_shows,
        COALESCE(ed.edge_count, 0) as edge_count
    FROM silver_enriched_tracks t
    LEFT JOIN melbourne_shows ms ON t.id = ms.track_id
    LEFT JOIN edge_density ed ON t.id = ed.track_id
    WHERE t.artist_name IS NOT NULL AND trim(t.artist_name) <> ''
      AND lower(trim(t.artist_name)) NOT IN ('unknown', 'unknown artist', 'various artists', 'va')
      AND t.track_title IS NOT NULL AND trim(t.track_title) NOT IN ('', '?', 'ID', 'ID - ID')
      AND NOT EXISTS (
        SELECT 1 FROM existing_targets et
        WHERE et.title = lower(trim(t.track_title))
          AND et.artist = lower(trim(t.artist_name))
    )
    """

    async with pool.acquire() as conn:
        rows = await conn.fetch(query)

    if not rows:
        return []

    suggestions = []
    for row in rows:
        if not has_valid_attribution(row["artist"], row["title"]):
            continue
        score = 0
        rationales = []

        if row['melbourne_shows'] >= 2:
            score += 50
            rationales.append(f"Heard on {row['melbourne_shows']} Melbourne shows")

        if row['camelot_key'] and row['edge_count'] <= 2:
            score += 30
            rationales.append(f"Low graph edge density in key {row['camelot_key']} ({row['edge_count']} edges)")
        elif row['edge_count'] <= 2:
            score += 15
            rationales.append(f"Low graph edge density ({row['edge_count']} edges)")

        score += 10
        rationales.append("0 existing target records")

        genres = row["genres"] if row["genres"] else []

        suggestions.append({
            "title": row["title"],
            "artist": row["artist"],
            "genres": genres,
            "rationale": " • ".join(rationales) if rationales else "Candidate for discovery",
            "priority_score": score
        })

    suggestions.sort(key=lambda x: x["priority_score"], reverse=True)

    return suggestions[:limit]
