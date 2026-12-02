"""
FastAPI wrapper for 1001Tracklists scraper
Handles both targeted and URL-based scraping modes

LEGACY: This file is not actively used. See Scrapy spiders in spiders/ directory.
"""
from fastapi import FastAPI, HTTPException, Response
from pydantic import BaseModel
from prometheus_client import generate_latest, CONTENT_TYPE_LATEST, Counter, Histogram
import subprocess
import json
import os
import logging
from typing import Dict, Any, Optional
from datetime import datetime
import time
import re
from urllib.parse import urlparse

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(title="1001Tracklists Scraper", version="2.0.0")

scrape_requests_total = Counter(
    'scraper_1001tl_requests_total',
    'Total scrape requests',
    ['status']
)

scrape_duration_seconds = Histogram(
    'scraper_1001tl_duration_seconds',
    'Scrape request duration',
    ['status'],
    buckets=[1, 5, 10, 30, 60, 120, 300, 600]
)

items_scraped_total = Counter(
    'scraper_1001tl_items_total',
    'Total items scraped',
    ['mode']
)

class ScrapeRequest(BaseModel):
    url: Optional[str] = None
    params: Optional[Dict[str, Any]] = {}
    task_id: Optional[str] = None
    target_track: Optional[Dict[str, Any]] = None

ALLOWED_1001TL_HOSTS = {"1001tracklists.com", "www.1001tracklists.com"}
SAFE_QUERY_RE = re.compile(r"^[\w\s\-\.,'&()/+:!?]{1,200}$")

def _validate_start_url(raw_url: str) -> str:
    if not raw_url or any(ch in raw_url for ch in ("\n", "\r", "\x00")):
        raise HTTPException(status_code=400, detail="Invalid URL")

    parsed = urlparse(raw_url.strip())
    if parsed.scheme not in {"http", "https"}:
        raise HTTPException(status_code=400, detail="Unsupported URL scheme")

    host = (parsed.hostname or "").lower()
    if host not in ALLOWED_1001TL_HOSTS:
        raise HTTPException(status_code=400, detail="URL host is not allowed")

    return raw_url.strip()

def _validate_search_query(query: str) -> str:
    q = (query or "").strip()
    if not SAFE_QUERY_RE.fullmatch(q):
        raise HTTPException(status_code=400, detail="Invalid search query")
    return q

@app.get("/health")
async def health_check():
    return {"status": "healthy", "scraper": "1001tracklists"}

@app.get("/metrics")
async def metrics():
    """Prometheus metrics endpoint"""
    return Response(
        content=generate_latest(),
        media_type=CONTENT_TYPE_LATEST
    )

@app.post("/scrape")
async def scrape_url(request: ScrapeRequest):
    """
    Execute scraping task
    Works in URL mode when URL is provided, otherwise targeted mode
    """
    task_id = request.task_id or f"1001tl_{datetime.now().strftime('%Y%m%d_%H%M%S')}"
    start_time = time.time()
    status = "error"

    try:
        cmd = [
            "scrapy", "crawl", "1001tracklists",
            "-L", "INFO",
            "-s", "LOG_ENABLED=1"
        ]

        if request.url:
            safe_url = _validate_start_url(request.url)
            logger.info(f"URL provided: {safe_url}")
            if '/search' in safe_url or 'main_search' in safe_url:
                logger.info("Search URL detected - using targeted mode to scrape search results")
                cmd.extend(["-a", "search_mode=targeted"])
                import urllib.parse
                parsed = urllib.parse.urlparse(request.url)
                params = urllib.parse.parse_qs(parsed.query)
                search_query = params.get('main_search', params.get('q', ['']))[0]
                if search_query:
                    safe_query = _validate_search_query(search_query)
                    logger.info(f"Search query extracted: {safe_query}")
                    cmd.extend(["-a", f"search_query={safe_query}"])
            elif '/tracklist/' in safe_url:
                logger.info("Direct tracklist URL - using start_urls parameter")
                cmd.extend(["-a", f"start_urls={safe_url}"])
                cmd.extend(["-a", "search_mode=targeted"])
            else:
                logger.info("Using targeted mode with custom start URL")
                cmd.extend(["-a", f"start_urls={safe_url}"])
                cmd.extend(["-a", "search_mode=discovery"])
        else:
            cmd.extend(["-a", "search_mode=targeted"])
            logger.info("No URL provided, running in targeted mode")

        cmd.extend(["-a", "force_run=true"])

        output_file = f"/tmp/{task_id}_1001tl.json"
        cmd.extend(["-o", output_file])

        logger.info(f"Executing command: {' '.join(cmd)}")

        headless = os.getenv('TRACKLISTS_1001_HEADLESS', 'True').lower() == 'true'
        default_timeout = 300 if headless else 1800
        timeout_seconds = int(os.getenv('SCRAPER_TIMEOUT', default_timeout))

        result = subprocess.run(
            cmd,
            capture_output=True,
            text=True,
            cwd="/app",
            timeout=timeout_seconds
        )

        if result.stdout:
            logger.info(f"Spider stdout: {result.stdout[:500]}")
        if result.stderr:
            logger.warning(f"Spider stderr: {result.stderr[:500]}")

        if result.returncode != 0:
            error_msg = result.stderr or result.stdout or "Unknown error"
            logger.error(f"Scrapy failed with code {result.returncode}: {error_msg}")

            duration = time.time() - start_time
            scrape_requests_total.labels(status='error').inc()
            scrape_duration_seconds.labels(status='error').observe(duration)

            return {
                "status": "error",
                "task_id": task_id,
                "error": f"Spider execution failed: {error_msg[:200]}",
                "returncode": result.returncode
            }

        output_exists = os.path.exists(output_file)
        output_size = os.path.getsize(output_file) if output_exists else 0

        items_count = 0
        if output_exists and output_size > 0:
            try:
                with open(output_file, 'r') as f:
                    data = json.load(f)
                    items_count = len(data) if isinstance(data, list) else 1
                    items_scraped_total.labels(mode='targeted').inc(items_count)
            except Exception as e:
                logger.warning(f"Could not count items in output file: {e}")

        status = "success"
        duration = time.time() - start_time
        scrape_requests_total.labels(status='success').inc()
        scrape_duration_seconds.labels(status='success').observe(duration)

        return {
            "status": "success",
            "task_id": task_id,
            "url": request.url,
            "mode": "targeted",
            "output_file": output_file if output_exists else None,
            "output_size": output_size,
            "items_count": items_count,
            "message": "Spider executed successfully with proper artist extraction"
        }

    except subprocess.TimeoutExpired:
        logger.error(f"Spider timeout for task {task_id}")
        duration = time.time() - start_time
        scrape_requests_total.labels(status='timeout').inc()
        scrape_duration_seconds.labels(status='timeout').observe(duration)
        return {
            "status": "timeout",
            "task_id": task_id,
            "error": "Spider execution timeout after 5 minutes"
        }
    except Exception as e:
        logger.error(f"Error executing spider: {str(e)}")
        duration = time.time() - start_time
        scrape_requests_total.labels(status='error').inc()
        scrape_duration_seconds.labels(status='error').observe(duration)
        return {
            "status": "error",
            "task_id": task_id,
            "error": str(e)
        }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8011)