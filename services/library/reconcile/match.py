from typing import List, Dict, Any
from dataclasses import dataclass

from contracts.normalise import combined_lookup
from common.metadata.matching import parse_title

@dataclass
class Candidate:
    library_id: str
    silver_id: str
    library_artist: str
    library_title: str
    silver_artist: str
    silver_title: str
    evidence: List[Dict[str, str]]

def find_candidates(library_rows: List[Dict[str, Any]], silver_rows: List[Dict[str, Any]]) -> List[Candidate]:
    candidates = []

    for lib in library_rows:
        for sil in silver_rows:
            if str(lib['id']) == str(sil['id']):
                continue

            evidence = []

            if lib.get('isrc') and sil.get('isrc') and lib['isrc'] == sil['isrc']:
                evidence.append({"rule": "isrc_equality", "value": lib['isrc']})

            if lib.get('musicbrainz_id') and sil.get('musicbrainz_id') and lib['musicbrainz_id'] == sil['musicbrainz_id']:
                evidence.append({"rule": "mbid_equality", "value": lib['musicbrainz_id']})

            # See ADR-028: use contracts.normalise.combined_lookup on both sides, never ad-hoc lowercase

            lib_norm_key = lib.get('norm_key') or combined_lookup(lib.get('artist_name', ''), lib.get('track_title', ''))
            sil_norm_key = combined_lookup(sil.get('artist_name', ''), sil.get('track_title', ''))

            if lib_norm_key == sil_norm_key:
                # See ADR-029: reject norm-key match when both sides have conflicting mix versions
                lib_parsed = parse_title(lib.get('track_title', ''))
                sil_parsed = parse_title(sil.get('track_title', ''))

                if lib_parsed.versions and sil_parsed.versions and lib_parsed.versions != sil_parsed.versions:
                    pass
                else:
                    evidence.append({"rule": "norm_key_equality", "value": lib_norm_key})

            if evidence:
                candidates.append(Candidate(
                    library_id=str(lib['id']),
                    silver_id=str(sil['id']),
                    library_artist=str(lib.get('artist_name', '')),
                    library_title=str(lib.get('track_title', '')),
                    silver_artist=str(sil.get('artist_name', '')),
                    silver_title=str(sil.get('track_title', '')),
                    evidence=evidence
                ))

    return candidates
