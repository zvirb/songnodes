import sys
print("SYS_PATH:", sys.path)

# See ADR-086: AsyncioSelectorReactor is required for scrapy-playwright
TWISTED_REACTOR = "twisted.internet.asyncioreactor.AsyncioSelectorReactor"


BOT_NAME = 'scrapers'

SPIDER_MODULES = ['spiders']
NEWSPIDER_MODULE = 'spiders'

USER_AGENT = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'

ROBOTSTXT_OBEY = False

CONCURRENT_REQUESTS = 8

DOWNLOAD_DELAY = 2
RANDOMIZE_DOWNLOAD_DELAY = 0.5

DOWNLOAD_TIMEOUT = 30


COOKIES_ENABLED = True

TELNETCONSOLE_ENABLED = False

DEFAULT_REQUEST_HEADERS = {
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7',
    'Accept-Language': 'en-US,en;q=0.9',
    'Accept-Encoding': 'gzip, deflate, br',
    'DNT': '1',
    'Connection': 'keep-alive',
    'Upgrade-Insecure-Requests': '1',
    'Sec-Fetch-Dest': 'document',
    'Sec-Fetch-Mode': 'navigate',
    'Sec-Fetch-Site': 'none',
    'Sec-Fetch-User': '?1',
    'sec-ch-ua': '"Not_A Brand";v="8", "Chromium";v="120", "Google Chrome";v="120"',
    'sec-ch-ua-mobile': '?0',
    'sec-ch-ua-platform': '"Linux"'
}


DOWNLOADER_MIDDLEWARES = {
}

DOWNLOAD_HANDLERS = {
    "http": "scrapy_playwright.handler.ScrapyPlaywrightDownloadHandler",
    "https": "scrapy_playwright.handler.ScrapyPlaywrightDownloadHandler",
}


ITEM_PIPELINES = {
   'pipelines.validation_pipeline.ValidationPipeline': 100,
   'pipelines.enrichment_pipeline.EnrichmentPipeline': 200,
   'pipelines.api_enrichment_pipeline.APIEnrichmentPipeline': 250,
   'nlp_fallback_pipeline.NLPFallbackPipeline': 260,
   'pipelines.persistence_pipeline.PersistencePipeline': 300,
   'pipelines.discogs_enrichment_pipeline.DiscogsEnrichmentPipeline': 400,
   'pipelines.reddit_validation_pipeline.RedditValidationPipeline': 450,
}

AUTOTHROTTLE_ENABLED = True
AUTOTHROTTLE_START_DELAY = 2
AUTOTHROTTLE_MAX_DELAY = 60
AUTOTHROTTLE_TARGET_CONCURRENCY = 1.0
AUTOTHROTTLE_DEBUG = True


# See ADR-086: TRACKLISTS_1001_HEADLESS=False enables manual CAPTCHA solving; --no-sandbox supports containers
import os
PLAYWRIGHT_BROWSER_TYPE = 'chromium'
PLAYWRIGHT_LAUNCH_OPTIONS = {
    'headless': os.getenv('TRACKLISTS_1001_HEADLESS', 'True').lower() == 'true',
    'args': [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-gpu',
        '--disable-software-rasterizer',
        '--single-process',
    ]
}

LOG_LEVEL = 'INFO'

RETRY_TIMES = 3
RETRY_HTTP_CODES = [500, 502, 503, 504, 522, 524, 408, 429]

if os.getenv('OLLAMA_URL'):
    OLLAMA_HOST = os.getenv('OLLAMA_URL')
elif os.getenv('KUBERNETES_SERVICE_HOST'):
    OLLAMA_HOST = 'http://ollama-maxwell.phoenix.svc.cluster.local:11434'
elif os.path.exists('/.dockerenv'):
    OLLAMA_HOST = 'http://ollama:11434'
else:
    OLLAMA_HOST = 'http://localhost:11434'
OLLAMA_MODEL = 'nomad-embed-text:latest'

ENABLE_NLP_FALLBACK = True
NLP_PROCESSOR_URL = 'http://nlp-processor:8021'
NLP_FALLBACK_TIMEOUT = 60
NLP_MIN_TRACK_THRESHOLD = 3
