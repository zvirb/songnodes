"""Mapping models/functions for importer"""
from typing import Dict, Any, List

def map_track(row: Dict[str, Any]) -> Dict[str, Any]:
    return {
        'track_id': row.get('id'),
        'artist': row.get('artist', 'Unknown'),
        'title': row.get('title', 'Unknown'),
        'isrc': row.get('isrc'),
        'tidal_id': row.get('tidal_id')
    }

def process_table(table_name: str, conn, payload: Dict[str, Any]):
    pass
