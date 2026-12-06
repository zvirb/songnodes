"""
Enhanced Scrapy Items for comprehensive music data collection
Compatible with the upgraded database schema including all metadata fields
"""
import scrapy
from datetime import datetime


class EnhancedArtistItem(scrapy.Item):
    """Enhanced artist item with complete metadata support"""
    artist_name = scrapy.Field()
    normalized_name = scrapy.Field()
    aliases = scrapy.Field()

    spotify_id = scrapy.Field()
    apple_music_id = scrapy.Field()
    youtube_channel_id = scrapy.Field()
    soundcloud_id = scrapy.Field()
    discogs_id = scrapy.Field()
    musicbrainz_id = scrapy.Field()

    genre_preferences = scrapy.Field()
    country = scrapy.Field()
    is_verified = scrapy.Field()
    follower_count = scrapy.Field()
    monthly_listeners = scrapy.Field()
    popularity_score = scrapy.Field()

    bio = scrapy.Field()
    formation_year = scrapy.Field()
    active_years = scrapy.Field()
    record_labels = scrapy.Field()
    social_media = scrapy.Field()
    metadata = scrapy.Field()
    external_urls = scrapy.Field()

    created_at = scrapy.Field()
    updated_at = scrapy.Field()
    data_source = scrapy.Field()
    scrape_timestamp = scrapy.Field()


class EnhancedTrackItem(scrapy.Item):
    """Enhanced track item with complete audio features and metadata"""
    track_id = scrapy.Field()
    track_name = scrapy.Field()
    artist_name = scrapy.Field()
    normalized_title = scrapy.Field()
    parsed_title = scrapy.Field()
    duration_ms = scrapy.Field()

    _bronze_id = scrapy.Field()

    isrc = scrapy.Field()
    spotify_id = scrapy.Field()
    apple_music_id = scrapy.Field()
    youtube_id = scrapy.Field()
    soundcloud_id = scrapy.Field()
    discogs_id = scrapy.Field()
    musicbrainz_id = scrapy.Field()

    bpm = scrapy.Field()
    musical_key = scrapy.Field()
    energy = scrapy.Field()
    danceability = scrapy.Field()
    valence = scrapy.Field()
    acousticness = scrapy.Field()
    instrumentalness = scrapy.Field()
    liveness = scrapy.Field()
    speechiness = scrapy.Field()
    loudness = scrapy.Field()

    release_date = scrapy.Field()
    genre = scrapy.Field()
    original_genre = scrapy.Field()
    genre_confidence = scrapy.Field()
    genre_match_score = scrapy.Field()
    subgenre = scrapy.Field()
    record_label = scrapy.Field()
    catalog_number = scrapy.Field()

    is_remix = scrapy.Field()
    is_mashup = scrapy.Field()
    is_live = scrapy.Field()
    is_cover = scrapy.Field()
    is_instrumental = scrapy.Field()
    is_explicit = scrapy.Field()

    remix_type = scrapy.Field()
    original_artist = scrapy.Field()
    remixer = scrapy.Field()
    mashup_components = scrapy.Field()

    popularity_score = scrapy.Field()
    play_count = scrapy.Field()
    like_count = scrapy.Field()
    comment_count = scrapy.Field()

    metadata = scrapy.Field()
    external_urls = scrapy.Field()
    audio_features = scrapy.Field()

    track_type = scrapy.Field()
    source_context = scrapy.Field()
    source_url = scrapy.Field()
    position_in_source = scrapy.Field()
    start_time = scrapy.Field()
    end_time = scrapy.Field()

    created_at = scrapy.Field()
    updated_at = scrapy.Field()
    data_source = scrapy.Field()
    scrape_timestamp = scrapy.Field()


class EnhancedSetlistItem(scrapy.Item):
    """Enhanced setlist/playlist item with comprehensive event metadata"""
    setlist_name = scrapy.Field()
    normalized_name = scrapy.Field()
    description = scrapy.Field()

    dj_artist_name = scrapy.Field()
    dj_artist_id = scrapy.Field()
    supporting_artists = scrapy.Field()

    event_name = scrapy.Field()
    event_type = scrapy.Field()
    venue_name = scrapy.Field()
    venue_location = scrapy.Field()
    venue_capacity = scrapy.Field()

    set_date = scrapy.Field()
    set_start_time = scrapy.Field()
    set_end_time = scrapy.Field()
    duration_minutes = scrapy.Field()
    last_updated_date = scrapy.Field()

    stage_name = scrapy.Field()
    set_type = scrapy.Field()
    audio_quality = scrapy.Field()

    genre_tags = scrapy.Field()
    mood_tags = scrapy.Field()
    bpm_range = scrapy.Field()
    total_tracks = scrapy.Field()

    spotify_playlist_id = scrapy.Field()
    soundcloud_playlist_id = scrapy.Field()
    mixcloud_id = scrapy.Field()
    youtube_playlist_id = scrapy.Field()

    play_count = scrapy.Field()
    like_count = scrapy.Field()
    comment_count = scrapy.Field()
    share_count = scrapy.Field()

    metadata = scrapy.Field()
    external_urls = scrapy.Field()

    created_at = scrapy.Field()
    updated_at = scrapy.Field()
    data_source = scrapy.Field()
    scrape_timestamp = scrapy.Field()
    _bronze_id = scrapy.Field()


class EnhancedTrackArtistItem(scrapy.Item):
    """Enhanced track-artist relationship with detailed role information"""
    track_name = scrapy.Field()
    track_id = scrapy.Field()
    artist_name = scrapy.Field()
    artist_id = scrapy.Field()

    artist_role = scrapy.Field()
    position = scrapy.Field()
    contribution_type = scrapy.Field()
    contribution_percentage = scrapy.Field()

    credit_name = scrapy.Field()
    is_alias = scrapy.Field()

    created_at = scrapy.Field()
    updated_at = scrapy.Field()
    data_source = scrapy.Field()
    scrape_timestamp = scrapy.Field()


class EnhancedSetlistTrackItem(scrapy.Item):
    """Enhanced setlist-track relationship with performance context"""
    setlist_name = scrapy.Field()
    setlist_id = scrapy.Field()
    track_name = scrapy.Field()
    track_id = scrapy.Field()
    track_order = scrapy.Field()
    artist_name = scrapy.Field()
    source_url = scrapy.Field()

    start_time = scrapy.Field()
    end_time = scrapy.Field()
    duration_seconds = scrapy.Field()

    transition_type = scrapy.Field()
    key_lock = scrapy.Field()
    tempo_change = scrapy.Field()

    crowd_response = scrapy.Field()
    is_peak_time = scrapy.Field()
    is_opener = scrapy.Field()
    is_closer = scrapy.Field()

    audio_quality = scrapy.Field()
    source_file_format = scrapy.Field()

    created_at = scrapy.Field()
    updated_at = scrapy.Field()
    data_source = scrapy.Field()
    scrape_timestamp = scrapy.Field()


class EnhancedVenueItem(scrapy.Item):
    """Venue information for complete event context"""
    venue_name = scrapy.Field()
    normalized_name = scrapy.Field()

    address = scrapy.Field()
    city = scrapy.Field()
    state_province = scrapy.Field()
    country = scrapy.Field()
    postal_code = scrapy.Field()
    latitude = scrapy.Field()
    longitude = scrapy.Field()

    venue_type = scrapy.Field()
    capacity = scrapy.Field()
    sound_system = scrapy.Field()
    stage_count = scrapy.Field()

    foursquare_id = scrapy.Field()
    facebook_id = scrapy.Field()
    google_place_id = scrapy.Field()

    metadata = scrapy.Field()
    external_urls = scrapy.Field()

    created_at = scrapy.Field()
    updated_at = scrapy.Field()
    data_source = scrapy.Field()
    scrape_timestamp = scrapy.Field()


class TargetTrackSearchItem(scrapy.Item):
    """Item for tracking which target tracks to search for"""
    track_title = scrapy.Field()
    primary_artist = scrapy.Field()
    featured_artists = scrapy.Field()
    genre = scrapy.Field()
    search_terms = scrapy.Field()
    priority = scrapy.Field()
    remix_variations = scrapy.Field()

    sources_to_search = scrapy.Field()
    search_status = scrapy.Field()
    results_found = scrapy.Field()

    created_at = scrapy.Field()
    data_source = scrapy.Field()


class EnhancedTrackAdjacencyItem(scrapy.Item):
    """Track adjacency relationship for graph edge creation"""
    track_1_name = scrapy.Field()
    track_1_id = scrapy.Field()
    track_2_name = scrapy.Field()
    track_2_id = scrapy.Field()

    track_1_position = scrapy.Field()
    track_2_position = scrapy.Field()
    distance = scrapy.Field()

    setlist_name = scrapy.Field()
    setlist_id = scrapy.Field()
    source_context = scrapy.Field()

    transition_type = scrapy.Field()
    occurrence_count = scrapy.Field()

    created_at = scrapy.Field()
    updated_at = scrapy.Field()
    data_source = scrapy.Field()
    scrape_timestamp = scrapy.Field()


class SetlistItem(scrapy.Item):
    event_id = scrapy.Field()
    artist_name = scrapy.Field()
    venue_name = scrapy.Field()
    event_date = scrapy.Field()
    source_url = scrapy.Field()

class TrackItem(scrapy.Item):
    track_id = scrapy.Field()
    track_name = scrapy.Field()
    track_url = scrapy.Field()
    source_platform = scrapy.Field()

class TrackArtistItem(scrapy.Item):
    track_id = scrapy.Field()
    artist_id = scrapy.Field()
    role = scrapy.Field()

class SetlistTrackItem(scrapy.Item):
    setlist_id = scrapy.Field()
    track_id = scrapy.Field()
    position = scrapy.Field()

class PlaylistTrackItem(scrapy.Item):
    playlist_id = scrapy.Field()
    track_id = scrapy.Field()
    position = scrapy.Field()


class PlaylistItem(scrapy.Item):
    """Playlist item for yielding playlist metadata from scrapers"""
    item_type = scrapy.Field()

    name = scrapy.Field()
    source = scrapy.Field()
    source_url = scrapy.Field()

    dj_name = scrapy.Field()
    artist_name = scrapy.Field()
    curator = scrapy.Field()

    event_name = scrapy.Field()
    event_date = scrapy.Field()
    venue_name = scrapy.Field()

    tracks = scrapy.Field()
    total_tracks = scrapy.Field()
    tracklist_count = scrapy.Field()

    description = scrapy.Field()
    genre_tags = scrapy.Field()
    duration_minutes = scrapy.Field()
    bpm_range = scrapy.Field()

    playlist_id = scrapy.Field()
    platform_id = scrapy.Field()
    playlist_type = scrapy.Field()
    dj_artist_id = scrapy.Field()

    scrape_error = scrapy.Field()
    last_scrape_attempt = scrapy.Field()
    parsing_version = scrapy.Field()

    data_source = scrapy.Field()
    scrape_timestamp = scrapy.Field()
    created_at = scrapy.Field()
    _bronze_id = scrapy.Field()




class SetlistSegmentItem(scrapy.Item):
    """
    Setlist segment for performance structure (Framework Section 5.2)

    Models different phases of a performance:
    - Main set
    - Encore
    - Warmup
    - B2B guest set
    """
    setlist_id = scrapy.Field()
    setlist_name = scrapy.Field()

    segment_order = scrapy.Field()
    segment_type = scrapy.Field()
    segment_name = scrapy.Field()

    start_time = scrapy.Field()
    end_time = scrapy.Field()
    duration_minutes = scrapy.Field()

    guest_artists = scrapy.Field()

    description = scrapy.Field()
    metadata = scrapy.Field()

    created_at = scrapy.Field()
    data_source = scrapy.Field()
    scrape_timestamp = scrapy.Field()


class TrackAliasItem(scrapy.Item):
    """
    Track alias for string variations (Framework Section 5.2)

    Stores raw scraped strings that resolve to canonical tracks.
    Enables tracking of how different sources represent the same track.
    """
    canonical_track_id = scrapy.Field()
    spotify_id = scrapy.Field()

    raw_string = scrapy.Field()
    normalized_string = scrapy.Field()
    source = scrapy.Field()
    source_url = scrapy.Field()

    parsed_artist = scrapy.Field()
    parsed_title = scrapy.Field()
    parsing_confidence = scrapy.Field()

    occurrence_count = scrapy.Field()
    first_seen = scrapy.Field()
    last_seen = scrapy.Field()

    created_at = scrapy.Field()
    updated_at = scrapy.Field()
    data_source = scrapy.Field()


class TrackMentionItem(scrapy.Item):
    """
    Social track mention (Framework Section 2.4 & 5.2)

    Links canonical tracks to social media discussions (Reddit, Twitter, etc.)
    Enables social analytics and trend tracking.
    """
    track_id = scrapy.Field()
    spotify_id = scrapy.Field()
    track_name = scrapy.Field()
    artist_name = scrapy.Field()

    platform = scrapy.Field()
    post_id = scrapy.Field()
    comment_id = scrapy.Field()
    thread_id = scrapy.Field()

    mention_text = scrapy.Field()
    context = scrapy.Field()

    post_url = scrapy.Field()
    thread_url = scrapy.Field()

    upvotes = scrapy.Field()
    comment_count = scrapy.Field()
    share_count = scrapy.Field()

    author_username = scrapy.Field()
    author_id = scrapy.Field()

    mention_timestamp = scrapy.Field()
    subreddit = scrapy.Field()
    hashtags = scrapy.Field()

    validated = scrapy.Field()
    validation_confidence = scrapy.Field()
    validation_timestamp = scrapy.Field()

    sentiment_score = scrapy.Field()
    sentiment_label = scrapy.Field()

    created_at = scrapy.Field()
    data_source = scrapy.Field()
    scrape_timestamp = scrapy.Field()