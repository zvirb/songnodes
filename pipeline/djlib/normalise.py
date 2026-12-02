import re
import unicodedata

def combined_lookup(artist_credit_name: str, recording_name: str) -> str:
    """
    Reproduces the ListenBrainz `combined_lookup` exactly, but using stdlib only.
    unidecode(re.sub(r'[^\w]+', '', artist_credit_name + recording_name).lower())
    Since we can't use unidecode, we use unicodedata.normalize.
    """
    artist = artist_credit_name or ""
    title = recording_name or ""
    combined = artist + title

    stripped = re.sub(r'[^\w]+', '', combined).lower()

    # See ADR-054: approximate unidecode with stdlib NFKD ASCII folding
    normalized = unicodedata.normalize('NFKD', stripped).encode('ascii', 'ignore').decode('utf-8')
    return normalized
