"""
Example Proxy Configuration for Scrapers
Copy this file to proxy_config.py and add your actual proxy credentials.

IMPORTANT: Never commit proxy_config.py to version control!
Add it to .gitignore.
"""

PROXY_LIST = [



]


PROXY_SETTINGS = {
    'ENABLE_PROXIES': True,

    'PROXY_STRATEGY': 'performance',

    'PROXY_HEALTH_CHECK_INTERVAL': 300,
    'PROXY_ENABLE_HEALTH_CHECKS': True,

    'PROXY_MAX_FAILURES': 3,
    'PROXY_COOLDOWN_PERIOD': 600,

    'MAX_PROXY_RETRIES': 3,
    'RETRY_WITH_NEW_PROXY': True,

    'USER_AGENT_STRATEGY': 'random',

    'DOWNLOADER_MIDDLEWARES': {
        'scrapy.downloadermiddlewares.useragent.UserAgentMiddleware': None,
        'scrapy.downloadermiddlewares.retry.RetryMiddleware': None,
        'middlewares.proxy_middleware.ProxyRotationMiddleware': 543,
    }
}

PROXY_CONFIG_BY_ENV = {
    'development': {
        'ENABLE_PROXIES': False,
        'USER_AGENT_STRATEGY': 'random'
    },
    'staging': {
        'ENABLE_PROXIES': True,
        'PROXY_STRATEGY': 'random',
        'PROXY_HEALTH_CHECK_INTERVAL': 600
    },
    'production': {
        'ENABLE_PROXIES': True,
        'PROXY_STRATEGY': 'performance',
        'PROXY_HEALTH_CHECK_INTERVAL': 300,
        'MAX_PROXY_RETRIES': 5
    }
}

PLATFORM_PROXY_STRATEGIES = {
    'spotify': {
        'PROXY_STRATEGY': 'performance',
        'DOWNLOAD_DELAY': 2.0,
        'MAX_PROXY_RETRIES': 5
    },
    'soundcloud': {
        'PROXY_STRATEGY': 'performance',
        'DOWNLOAD_DELAY': 1.5,
        'MAX_PROXY_RETRIES': 3
    },
    'youtube': {
        'PROXY_STRATEGY': 'least_used',
        'DOWNLOAD_DELAY': 1.0,
        'MAX_PROXY_RETRIES': 3
    },
    '1001tracklists': {
        'PROXY_STRATEGY': 'random',
        'DOWNLOAD_DELAY': 2.5,
        'MAX_PROXY_RETRIES': 2
    },
    'mixesdb': {
        'PROXY_STRATEGY': 'round_robin',
        'DOWNLOAD_DELAY': 2.0,
        'MAX_PROXY_RETRIES': 2
    }
}