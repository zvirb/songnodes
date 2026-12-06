"""
Centralized ItemLoader Definitions for SongNodes (Spec Section V.1)

MANDATORY: All spiders MUST use ItemLoaders for data extraction.
Direct Item dictionary population is PROHIBITED.

ItemLoaders provide:
- Separation of parsing logic (finding data) from cleaning logic (processing data)
- Reusable, composable processors
- Consistent data transformation across all spiders
- Field-level atomic transformations

Best Practices:
- input_processors: Applied to EACH extracted value (use MapCompose for atomic transforms)
- output_processors: Applied to FINAL list of values (use TakeFirst, Join, etc.)
- Processors from utils.processors are atomic, context-free functions
"""
from scrapy.loader import ItemLoader
from itemloaders.processors import TakeFirst, MapCompose, Join, Identity, Compose
from datetime import datetime

from utils.processors import (
    strip_text,
    lowercase,
    uppercase,
    normalize_whitespace,
    remove_html_tags,
    clean_price,
    to_int,
    to_float,
    clean_bpm,
    parse_flexible_date,
    parse_duration_seconds,
    absolute_url,
    normalize_url,
    normalize_artist_name,
    clean_track_title,
    parse_musical_key,
    split_comma,
    unique_list,
)

from items import (
    EnhancedArtistItem,
    EnhancedTrackItem,
    EnhancedSetlistItem,
    EnhancedVenueItem,
    PlaylistItem,
)



class ArtistLoader(ItemLoader):
    """
    ItemLoader for EnhancedArtistItem.

    Usage in spider:
        loader = ArtistLoader(item=EnhancedArtistItem(), response=response)
        loader.add_css('artist_name', 'h1.artist-name::text')
        loader.add_xpath('bio', '//div[@class="bio"]/text()')
        artist_item = loader.load_item()
    """
    default_item_class = EnhancedArtistItem
    default_output_processor = TakeFirst()

    artist_name_in = MapCompose(strip_text, normalize_artist_name)
    normalized_name_in = MapCompose(strip_text, lowercase, normalize_artist_name)

    spotify_id_in = MapCompose(strip_text)
    apple_music_id_in = MapCompose(strip_text)
    discogs_id_in = MapCompose(strip_text)
    musicbrainz_id_in = MapCompose(strip_text)

    genre_preferences_in = MapCompose(strip_text, lowercase)
    genre_preferences_out = unique_list

    country_in = MapCompose(strip_text, uppercase)

    is_verified_in = MapCompose(lambda x: str(x).lower() in ('true', '1', 'yes', 'verified'))

    follower_count_in = MapCompose(to_int)
    monthly_listeners_in = MapCompose(to_int)
    popularity_score_in = MapCompose(to_int)
    formation_year_in = MapCompose(to_int)

    bio_in = MapCompose(remove_html_tags, normalize_whitespace)
    bio_out = Join('\n')

    aliases_in = MapCompose(strip_text)
    aliases_out = unique_list

    record_labels_in = MapCompose(strip_text)
    record_labels_out = unique_list

    metadata_out = Identity()
    external_urls_out = Identity()
    social_media_out = Identity()

    created_at_in = MapCompose(parse_flexible_date)
    updated_at_in = MapCompose(parse_flexible_date)
    data_source_in = MapCompose(strip_text)



class TrackLoader(ItemLoader):
    """
    ItemLoader for EnhancedTrackItem.

    Usage in spider:
        loader = TrackLoader(item=EnhancedTrackItem(), response=response)
        loader.add_css('track_name', 'h1.track-title::text')
        loader.add_css('bpm', 'span.bpm::text')
        track_item = loader.load_item()
    """
    default_item_class = EnhancedTrackItem
    default_output_processor = TakeFirst()

    track_name_in = MapCompose(strip_text, clean_track_title)
    normalized_title_in = MapCompose(strip_text, lowercase, clean_track_title)

    isrc_in = MapCompose(strip_text, uppercase)
    spotify_id_in = MapCompose(strip_text)
    apple_music_id_in = MapCompose(strip_text)
    youtube_id_in = MapCompose(strip_text)
    soundcloud_id_in = MapCompose(strip_text)
    discogs_id_in = MapCompose(strip_text)
    musicbrainz_id_in = MapCompose(strip_text)

    duration_ms_in = MapCompose(to_int)

    bpm_in = MapCompose(clean_bpm, to_int)
    musical_key_in = MapCompose(parse_musical_key)

    energy_in = MapCompose(to_float)
    danceability_in = MapCompose(to_float)
    valence_in = MapCompose(to_float)
    acousticness_in = MapCompose(to_float)
    instrumentalness_in = MapCompose(to_float)
    liveness_in = MapCompose(to_float)
    speechiness_in = MapCompose(to_float)

    loudness_in = MapCompose(to_float)

    release_date_in = MapCompose(parse_flexible_date)
    genre_in = MapCompose(strip_text, lowercase)
    subgenre_in = MapCompose(strip_text, lowercase)
    record_label_in = MapCompose(strip_text)

    is_remix_in = MapCompose(lambda x: str(x).lower() in ('true', '1', 'yes', 'remix'))
    is_mashup_in = MapCompose(lambda x: str(x).lower() in ('true', '1', 'yes', 'mashup'))
    is_live_in = MapCompose(lambda x: str(x).lower() in ('true', '1', 'yes', 'live'))
    is_cover_in = MapCompose(lambda x: str(x).lower() in ('true', '1', 'yes', 'cover'))
    is_instrumental_in = MapCompose(lambda x: str(x).lower() in ('true', '1', 'yes', 'instrumental'))
    is_explicit_in = MapCompose(lambda x: str(x).lower() in ('true', '1', 'yes', 'explicit'))

    remix_type_in = MapCompose(strip_text)
    original_artist_in = MapCompose(strip_text, normalize_artist_name)
    remixer_in = MapCompose(strip_text, normalize_artist_name)

    mashup_components_in = MapCompose(strip_text)
    mashup_components_out = unique_list

    popularity_score_in = MapCompose(to_int)
    play_count_in = MapCompose(to_int)
    like_count_in = MapCompose(to_int)
    comment_count_in = MapCompose(to_int)

    track_type_in = MapCompose(strip_text)
    source_context_in = MapCompose(strip_text)
    position_in_source_in = MapCompose(to_int)

    start_time_in = MapCompose(parse_duration_seconds)
    end_time_in = MapCompose(parse_duration_seconds)

    metadata_out = Identity()
    external_urls_out = Identity()
    audio_features_out = Identity()

    created_at_in = MapCompose(parse_flexible_date)
    updated_at_in = MapCompose(parse_flexible_date)
    data_source_in = MapCompose(strip_text)



class SetlistLoader(ItemLoader):
    """
    ItemLoader for EnhancedSetlistItem.

    Usage in spider:
        loader = SetlistLoader(item=EnhancedSetlistItem(), response=response)
        loader.add_css('setlist_name', 'h1.setlist-title::text')
        loader.add_css('event_date', 'time.event-date::attr(datetime)')
        setlist_item = loader.load_item()
    """
    default_item_class = EnhancedSetlistItem
    default_output_processor = TakeFirst()

    setlist_name_in = MapCompose(strip_text, clean_track_title)
    normalized_name_in = MapCompose(strip_text, lowercase)

    description_in = MapCompose(remove_html_tags, normalize_whitespace)
    description_out = Join('\n')

    dj_artist_name_in = MapCompose(strip_text, normalize_artist_name)
    dj_artist_id_in = MapCompose(strip_text)

    supporting_artists_in = MapCompose(strip_text, normalize_artist_name)
    supporting_artists_out = unique_list

    event_name_in = MapCompose(strip_text)
    event_type_in = MapCompose(strip_text, lowercase)
    venue_name_in = MapCompose(strip_text)
    venue_location_in = MapCompose(strip_text)
    venue_capacity_in = MapCompose(to_int)

    set_date_in = MapCompose(parse_flexible_date)
    set_start_time_in = MapCompose(strip_text)
    set_end_time_in = MapCompose(strip_text)
    duration_minutes_in = MapCompose(to_int)
    last_updated_date_in = MapCompose(parse_flexible_date)

    stage_name_in = MapCompose(strip_text)
    set_type_in = MapCompose(strip_text, lowercase)
    audio_quality_in = MapCompose(strip_text, lowercase)

    genre_tags_in = MapCompose(strip_text, lowercase)
    genre_tags_out = unique_list

    mood_tags_in = MapCompose(strip_text, lowercase)
    mood_tags_out = unique_list

    bpm_range_out = Identity()

    total_tracks_in = MapCompose(to_int)

    spotify_playlist_id_in = MapCompose(strip_text)
    soundcloud_playlist_id_in = MapCompose(strip_text)
    mixcloud_id_in = MapCompose(strip_text)
    youtube_playlist_id_in = MapCompose(strip_text)

    play_count_in = MapCompose(to_int)
    like_count_in = MapCompose(to_int)
    comment_count_in = MapCompose(to_int)
    share_count_in = MapCompose(to_int)

    metadata_out = Identity()
    external_urls_out = Identity()

    created_at_in = MapCompose(parse_flexible_date)
    updated_at_in = MapCompose(parse_flexible_date)
    data_source_in = MapCompose(strip_text)



class VenueLoader(ItemLoader):
    """ItemLoader for EnhancedVenueItem."""
    default_item_class = EnhancedVenueItem
    default_output_processor = TakeFirst()

    venue_name_in = MapCompose(strip_text)
    normalized_name_in = MapCompose(strip_text, lowercase)

    address_in = MapCompose(strip_text)
    city_in = MapCompose(strip_text)
    state_province_in = MapCompose(strip_text)
    country_in = MapCompose(strip_text, uppercase)
    postal_code_in = MapCompose(strip_text)

    latitude_in = MapCompose(to_float)
    longitude_in = MapCompose(to_float)

    venue_type_in = MapCompose(strip_text, lowercase)
    capacity_in = MapCompose(to_int)
    sound_system_in = MapCompose(strip_text)
    stage_count_in = MapCompose(to_int)

    foursquare_id_in = MapCompose(strip_text)
    facebook_id_in = MapCompose(strip_text)
    google_place_id_in = MapCompose(strip_text)

    metadata_out = Identity()
    external_urls_out = Identity()

    created_at_in = MapCompose(parse_flexible_date)
    updated_at_in = MapCompose(parse_flexible_date)
    data_source_in = MapCompose(strip_text)



class PlaylistLoader(ItemLoader):
    """
    ItemLoader for PlaylistItem (legacy compatibility).

    Simpler loader for basic playlist scraping.
    """
    default_item_class = PlaylistItem
    default_output_processor = TakeFirst()

    name_in = MapCompose(strip_text)
    source_in = MapCompose(strip_text)
    source_url_in = MapCompose(strip_text, normalize_url)

    dj_name_in = MapCompose(strip_text, normalize_artist_name)
    artist_name_in = MapCompose(strip_text, normalize_artist_name)
    curator_in = MapCompose(strip_text)

    event_name_in = MapCompose(strip_text)
    event_date_in = MapCompose(parse_flexible_date)
    venue_name_in = MapCompose(strip_text)

    tracks_in = MapCompose(strip_text)
    tracks_out = unique_list

    total_tracks_in = MapCompose(to_int)

    description_in = MapCompose(remove_html_tags, normalize_whitespace)

    genre_tags_in = MapCompose(strip_text, lowercase)
    genre_tags_out = unique_list

    duration_minutes_in = MapCompose(to_int)

    playlist_id_in = MapCompose(strip_text)
    platform_id_in = MapCompose(strip_text)

    data_source_in = MapCompose(strip_text)
    scrape_timestamp_in = MapCompose(parse_flexible_date)
    created_at_in = MapCompose(parse_flexible_date)



def create_loader_with_base_url(loader_class, response, base_url=None):
    """
    Factory function to create ItemLoader with automatic base URL resolution.

    Usage:
        loader = create_loader_with_base_url(TrackLoader, response)
        loader.add_css('track_url', 'a.track-link::attr(href)')  # Auto-resolves relative URLs
    """
    base_url = base_url or response.url

    class UrlAwareLoader(loader_class):
        track_url_in = MapCompose(lambda url: absolute_url(url, base_url))
        source_url_in = MapCompose(lambda url: absolute_url(url, base_url))
        artist_url_in = MapCompose(lambda url: absolute_url(url, base_url))

    return UrlAwareLoader(response=response)
