"""
Enhanced Reddit Spider for Contemporary Music Discovery
Focuses on electronic music subreddits and track discussions
"""
import scrapy
import re
try:
    import praw
    PRAW_AVAILABLE = True
except ImportError:
    PRAW_AVAILABLE = False
    print("⚠️ Warning: praw not installed - reddit_spider will not be functional")

from datetime import datetime
from urllib.parse import quote

try:
    from ..items import (
        EnhancedTrackItem,
        EnhancedSetlistItem,
        EnhancedTrackArtistItem
    )
    from ..nlp_spider_mixin import NLPFallbackSpiderMixin
except ImportError:
    import sys
    import os
    sys.path.append(os.path.dirname(os.path.dirname(__file__)))
    from items import (
        EnhancedTrackItem,
        EnhancedSetlistItem,
        EnhancedTrackArtistItem
    )
    from nlp_spider_mixin import NLPFallbackSpiderMixin


class RedditSpider(NLPFallbackSpiderMixin, scrapy.Spider):
    name = 'reddit'
    allowed_domains = ['reddit.com', 'old.reddit.com', 'www.reddit.com']

    custom_settings = {
        'USER_AGENT': 'MusicDB Enhanced Scraper 2.0 (Electronic Music Discovery)',
        'DOWNLOAD_DELAY': 3,
        'CONCURRENT_REQUESTS': 1,
        'ROBOTSTXT_OBEY': True,
        'RETRY_TIMES': 3,
        'RETRY_HTTP_CODES': [500, 502, 503, 504, 408, 429]
    }

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)

        from .improved_search_strategies import get_reddit_searches
        self.search_items = get_reddit_searches()

        self.start_urls = self.generate_reddit_urls()

    def generate_reddit_urls(self):
        """Generate Reddit search URLs for contemporary tracks"""
        urls = []
        base_url = "https://old.reddit.com"

        subreddits = [
            'EDM', 'electronicmusic', 'House', 'Techno', 'tech_house',
            'MelodicTechno', 'Trance', 'DnB', 'dubstep', 'trap',
            'futurebass', 'aves', 'festivals', 'electricdaisycarnival'
        ]

        hot_searches = [
            'FISHER', 'Anyma', 'Fred again', 'Chris Lake', 'John Summit',
            'Dom Dolla', 'Mau P', 'Swedish House Mafia 2024', 'Alok',
            'Losing It', 'Consciousness', 'Marea', 'Turn On The Lights',
            'Where You Are', 'Miracle Maker', 'girl$',
            'tracklist 2024', 'setlist 2024', 'EDC 2024', 'Tomorrowland 2024',
            'Ultra 2024', 'best tracks 2024', 'ID track'
        ]

        for subreddit in subreddits[:10]:
            for search_term in hot_searches[:5]:
                search_query = quote(search_term)
                urls.append(f"{base_url}/r/{subreddit}/search?q={search_query}&restrict_sr=on&sort=relevance&t=year")

            urls.append(f"{base_url}/r/{subreddit}/top/?t=month")
            urls.append(f"{base_url}/r/{subreddit}/hot/")

        for search_term in ['FISHER setlist', 'Anyma tracklist', 'Fred again playlist']:
            search_query = quote(search_term)
            urls.append(f"{base_url}/search?q={search_query}&sort=new&t=month")

        return urls[:50]

    def parse(self, response):
        """Parse Reddit search results or subreddit pages"""

        if '/search' in response.url or '/hot' in response.url or '/top' in response.url:
            post_links = response.css('a.title::attr(href)').getall()
            if not post_links:
                post_links = response.css('h3 a::attr(href)').getall()

            for link in post_links[:10]:
                if not link.startswith('http'):
                    link = 'https://old.reddit.com' + link

                if any(keyword in link.lower() for keyword in ['tracklist', 'setlist', 'playlist', 'mix', 'set', 'live']):
                    yield scrapy.Request(
                        url=link,
                        callback=self.parse_post,
                        meta={'source_url': response.url}
                    )

        else:
            yield from self.parse_post(response)

    def parse_post(self, response):
        """Parse individual Reddit post for music information"""

        title = response.css('h1::text').get() or response.css('title::text').get() or ''

        post_body = ' '.join(response.css('div.usertext-body div.md *::text').getall())
        if not post_body:
            post_body = ' '.join(response.css('div[data-test-id="post-content"] *::text').getall())

        combined_text = title + '\n' + post_body

        tracks_found = []
        extraction_method = 'regex'

        if self.enable_nlp_fallback and len(combined_text) > 100:
            self.logger.info(f"Trying NLP extraction for Reddit post: {response.url}")
            nlp_tracks = self.extract_via_nlp_sync(combined_text, response.url)

            if nlp_tracks and len(nlp_tracks) >= 3:
                tracks_found = []
                for track in nlp_tracks:
                    tracks_found.append({
                        'name': track.get('track_name', 'Unknown'),
                        'artist': track.get('artist_name'),
                        'timestamp': track.get('start_time')
                    })
                extraction_method = 'nlp'
                self.logger.info(f"NLP extraction found {len(tracks_found)} tracks")

        if not tracks_found or len(tracks_found) < 3:
            self.logger.info(f"Falling back to regex pattern extraction for {response.url}")
            tracks_found = self.extract_track_info(combined_text)
            extraction_method = 'regex'

        if tracks_found:
            self.logger.info(
                f"Extracted {len(tracks_found)} tracks from Reddit post using {extraction_method} method: {response.url}"
            )

            setlist_name = self.extract_setlist_name(title)
            if setlist_name:
                yield EnhancedSetlistItem(
                    setlist_name=setlist_name,
                    dj_artist_name=self.extract_artist_from_title(title),
                    event_name=self.extract_event_from_title(title),
                    venue_name=None,
                    set_date=self.extract_date_from_post(response),
                    last_updated_date=datetime.utcnow(),
                    data_source='reddit',
                    source_url=response.url
                )

                for idx, track_info in enumerate(tracks_found):
                    yield EnhancedTrackItem(
                        track_name=track_info['name'],
                        original_artist=track_info.get('artist'),
                        remixer_artist=track_info.get('remixer'),
                        genre=track_info.get('genre'),
                        is_remix=bool(track_info.get('remixer')),
                        is_mashup='vs' in track_info['name'].lower() or 'mashup' in track_info['name'].lower(),
                        data_source='reddit'
                    )

                    if track_info.get('artist'):
                        yield EnhancedTrackArtistItem(
                            track_name=track_info['name'],
                            artist_name=track_info['artist'],
                            artist_role='original',
                            data_source='reddit'
                        )

    def extract_track_info(self, text):
        """Extract track information from Reddit post text"""
        tracks = []

        patterns = [
            r'^\d+\.\s+([^-–]+?)\s*[-–]\s*(.+?)(?:\s*\[(.+?)\])?$',
            r'^\[(\d+:\d+)\]\s*([^-–]+?)\s*[-–]\s*(.+?)$',
            r'^[•·-]\s*([^-–]+?)\s*[-–]\s*(.+?)(?:\s*\((.+?)\))?$',
            r'^(?:ID\s*[-–]\s*)?([^-–]+?)\s*[-–]\s*(.+?)$'
        ]

        lines = text.split('\n')
        for line in lines:
            line = line.strip()
            if not line:
                continue

            for pattern in patterns:
                match = re.match(pattern, line, re.MULTILINE)
                if match:
                    groups = match.groups()
                    track = {}

                    if pattern.startswith(r'^\['):
                        track['timestamp'] = groups[0]
                        track['artist'] = groups[1].strip() if len(groups) > 1 else None
                        track['name'] = groups[2].strip() if len(groups) > 2 else groups[1].strip()
                    else:
                        track['artist'] = groups[0].strip() if groups[0] else None
                        track['name'] = groups[1].strip() if len(groups) > 1 else groups[0].strip()

                        if len(groups) > 2 and groups[2]:
                            if 'remix' in groups[2].lower():
                                track['remixer'] = groups[2].replace('Remix', '').strip()

                    track['name'] = re.sub(r'\s+', ' ', track['name'])

                    if track.get('name') and len(track['name']) > 3:
                        tracks.append(track)
                    break

        return tracks

    def extract_setlist_name(self, title):
        """Extract setlist name from post title"""
        patterns = [
            r'(.+?)\s+(?:@|at)\s+(.+?)(?:\s+\d{4})?',
            r'(.+?)\s+(?:tracklist|setlist|playlist)',
            r'(?:tracklist|setlist|playlist)\s*:\s*(.+)',
        ]

        for pattern in patterns:
            match = re.search(pattern, title, re.IGNORECASE)
            if match:
                return match.group(0)

        return title if 'track' in title.lower() or 'set' in title.lower() else None

    def extract_artist_from_title(self, title):
        """Extract artist name from post title"""
        patterns = [
            r'^([^@\-–]+?)(?:\s*[@\-–])',
            r'^\[([^\]]+)\]',
            r'^(\w+(?:\s+\w+)?)\s+(?:live|set|mix)',
        ]

        for pattern in patterns:
            match = re.search(pattern, title, re.IGNORECASE)
            if match:
                return match.group(1).strip()

        return None

    def extract_event_from_title(self, title):
        """Extract event name from post title"""
        events = [
            'EDC', 'Ultra', 'Tomorrowland', 'Coachella', 'Electric Forest',
            'Creamfields', 'Electric Zoo', 'Beyond Wonderland', 'Lost Lands'
        ]

        for event in events:
            if event.lower() in title.lower():
                pattern = rf'{event}[^,\s]*\s*\d{{4}}'
                match = re.search(pattern, title, re.IGNORECASE)
                if match:
                    return match.group(0)
                return event

        return None

    def extract_date_from_post(self, response):
        """Extract date from Reddit post metadata"""
        time_element = response.css('time::attr(datetime)').get()
        if time_element:
            try:
                return datetime.fromisoformat(time_element.replace('Z', '+00:00'))
            except:
                pass

        return None
