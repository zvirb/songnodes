# ADR-009: Keep `MockSpider` stub for standalone `EnrichmentPipeline` execution

- **Status:** Accepted
- **Date:** 2026-12-02
- **Code references:**
  - `scraper-orchestrator/enrich_existing_tracks.py` (line 51)

## Context

`ExistingTracksEnricher` runs `scrapers.pipelines.enrichment_pipeline.EnrichmentPipeline` outside a Scrapy crawl process to backfill existing database tracks. Scrapy's pipeline interface (`process_item(item, spider)` and `close_spider(spider)`) requires a spider object exposing `.name`.

## Decision

Construct a minimal `self.mock_spider = type('MockSpider', (), {'name': 'existing_tracks_enricher'})()` stub in `ExistingTracksEnricher.__init__` and pass it to `EnrichmentPipeline`. Do not remove it as stray test/mock code unless `EnrichmentPipeline` itself drops the `spider` parameter.

## Consequences

- Standalone batch enrichment reuses the exact Scrapy `EnrichmentPipeline` implementation without launching a full Scrapy crawler.
