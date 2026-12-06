"""
RabbitMQ Queue Consumer for Enrichment Workers
===============================================

Consumes enrichment tasks from RabbitMQ and processes them asynchronously.
Blueprint Section 3: Decoupled Enrichment Processing

This consumer enables:
- Horizontal scaling (multiple worker instances)
- Independent scaling of enrichment from scraping
- Load balancing via RabbitMQ
- Graceful shutdown with message acknowledgment
"""

import os
import asyncio
import logging
import json
from typing import Dict, Optional
from datetime import datetime

import aio_pika
from aio_pika import IncomingMessage
from aio_pika.abc import AbstractIncomingMessage

from worker_bootstrap import WorkerBootstrap
from main import EnrichmentTask, EnrichmentResult, EnrichmentStatus

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)


class EnrichmentQueueConsumer:
    """
    RabbitMQ consumer for enrichment tasks.
    Blueprint Section 3.3: Queue Consumer Implementation
    """

    def __init__(
        self,
        queue_name: str = 'metadata_enrichment_queue',
        rabbitmq_url: Optional[str] = None,
        prefetch_count: int = 1,
        bootstrap: Optional[WorkerBootstrap] = None
    ):
        self.queue_name = queue_name
        self.prefetch_count = prefetch_count
        self.bootstrap = bootstrap

        if rabbitmq_url:
            self.rabbitmq_url = rabbitmq_url
        else:
            host = os.getenv('RABBITMQ_HOST', 'rabbitmq')
            port = int(os.getenv('RABBITMQ_PORT', 5672))
            user = os.getenv('RABBITMQ_USER', 'musicdb')
            password = os.getenv('RABBITMQ_PASS')
            vhost = os.getenv('RABBITMQ_VHOST', 'musicdb')

            self.rabbitmq_url = f"amqp://{user}:{password}@{host}:{port}/{vhost}"

        self.connection = None
        self.channel = None
        self.queue = None
        self.consumer_tag = None

        self.stats = {
            'messages_processed': 0,
            'messages_succeeded': 0,
            'messages_failed': 0,
            'messages_requeued': 0,
            'start_time': datetime.utcnow()
        }

    async def connect(self):
        """Establish connection to RabbitMQ with reconnection support"""
        try:
            self.connection = await aio_pika.connect_robust(
                self.rabbitmq_url,
                timeout=30
            )

            self.channel = await self.connection.channel()

            # See ADR-087: prefetch_count=1 ensures fair worker dispatch
            await self.channel.set_qos(prefetch_count=self.prefetch_count)

            self.queue = await self.channel.declare_queue(
                self.queue_name,
                durable=True,
                passive=False
            )

            logger.info(f"✓ Connected to RabbitMQ queue: {self.queue_name}")
            logger.info(f"  Prefetch count: {self.prefetch_count}")
            logger.info(f"  Queue depth: {self.queue.declaration_result.message_count} messages")

        except Exception as e:
            logger.error(f"Failed to connect to RabbitMQ: {e}")
            raise

    async def process_message(self, message: AbstractIncomingMessage):
        """
        Process a single enrichment task.
        Blueprint Section 6.1: Robust Error Handling with Retries
        """
        async with message.process():
            try:
                task_data = json.loads(message.body.decode())

                logger.info(f"Processing enrichment task: {task_data.get('track_id', 'unknown')}")

                track_id = task_data.get('track_id')
                artist_name = task_data.get('artist')
                track_title = task_data.get('title')
                priority = task_data.get('priority', 5)
                retry_count = task_data.get('retry_count', 0)

                if not all([track_id, artist_name, track_title]):
                    raise ValueError(f"Missing required fields: track_id={track_id}, artist={artist_name}, title={track_title}")

                enrichment_task = EnrichmentTask(
                    track_id=track_id,
                    artist_name=artist_name,
                    track_title=track_title,
                    priority=priority,
                    existing_spotify_id=task_data.get('spotify_id'),
                    existing_isrc=task_data.get('isrc'),
                    existing_musicbrainz_id=task_data.get('musicbrainz_id'),
                    force_refresh=task_data.get('force_refresh', False),
                    correlation_id=task_data.get('correlation_id', 'queue-consumer')
                )

                if self.bootstrap and self.bootstrap.enrichment_pipeline:
                    result: EnrichmentResult = await self.bootstrap.enrichment_pipeline.enrich_track(enrichment_task)

                    if result.status == EnrichmentStatus.COMPLETED:
                        self.stats['messages_succeeded'] += 1
                        logger.info(
                            f"✓ Enriched: {artist_name} - {track_title}",
                            sources=len(result.sources_used),
                            cached=result.cached
                        )
                    elif result.status == EnrichmentStatus.PARTIAL:
                        self.stats['messages_succeeded'] += 1
                        logger.warning(
                            f"⚠ Partial enrichment: {artist_name} - {track_title}",
                            sources=len(result.sources_used)
                        )
                    else:
                        self.stats['messages_failed'] += 1
                        logger.warning(f"⚠ Enrichment failed: {artist_name} - {track_title}", errors=result.errors)

                        if retry_count < 3:
                            await self._requeue_with_backoff(task_data, retry_count)
                        else:
                            logger.error(f"❌ Max retries exceeded for: {artist_name} - {track_title}")
                            # See ADR-087: rejected and malformed messages route to x-dead-letter-exchange via manual ack
                            raise Exception(f"Max retries exceeded (retry_count={retry_count})")
                else:
                    logger.error("No enrichment pipeline available - cannot process task")
                    raise Exception("Enrichment pipeline not initialized")

                self.stats['messages_processed'] += 1


            except json.JSONDecodeError as e:
                logger.error(f"Invalid JSON in message: {e}")
                self.stats['messages_failed'] += 1

            except Exception as e:
                logger.error(f"Error processing message: {e}")
                self.stats['messages_failed'] += 1
                raise

    async def _requeue_with_backoff(self, task_data: Dict, retry_count: int):
        """
        Requeue failed message with exponential backoff.
        Blueprint Section 6.1: Exponential Backoff
        """
        backoff_seconds = 2 ** retry_count

        task_data['retry_count'] = retry_count + 1
        task_data['retry_scheduled_at'] = datetime.utcnow().isoformat()

        await self.channel.default_exchange.publish(
            aio_pika.Message(
                body=json.dumps(task_data).encode(),
                delivery_mode=aio_pika.DeliveryMode.PERSISTENT,
                expiration=str(backoff_seconds * 1000),
                headers={'x-retry-count': retry_count + 1}
            ),
            routing_key=self.queue_name
        )

        self.stats['messages_requeued'] += 1
        logger.info(f"⏳ Requeued with {backoff_seconds}s backoff (retry {retry_count + 1}/3)")

    async def start_consuming(self):
        """
        Start consuming messages from the queue.
        Blueprint Section 3.3: Consumer Loop
        """
        logger.info(f"🚀 Starting consumer for queue: {self.queue_name}")

        try:
            await self.queue.consume(
                self.process_message,
                no_ack=False
            )

            logger.info("✓ Consumer started successfully")
            logger.info("Waiting for enrichment tasks...")

        except Exception as e:
            logger.error(f"Failed to start consumer: {e}")
            raise

    async def stop_consuming(self):
        """Graceful shutdown of consumer"""
        logger.info("Stopping consumer...")

        if self.consumer_tag:
            await self.queue.cancel(self.consumer_tag)

        duration = (datetime.utcnow() - self.stats['start_time']).total_seconds()
        logger.info("\n" + "="*60)
        logger.info("Consumer Statistics")
        logger.info("="*60)
        logger.info(f"Messages processed:  {self.stats['messages_processed']}")
        logger.info(f"Messages succeeded:  {self.stats['messages_succeeded']}")
        logger.info(f"Messages failed:     {self.stats['messages_failed']}")
        logger.info(f"Messages requeued:   {self.stats['messages_requeued']}")
        logger.info(f"Runtime:             {duration:.1f}s")
        logger.info(f"Throughput:          {self.stats['messages_processed'] / duration:.2f} msg/sec")
        logger.info("="*60)

    async def close(self):
        """Close RabbitMQ connection"""
        if self.connection and not self.connection.is_closed:
            await self.connection.close()
            logger.info("✓ RabbitMQ connection closed")


async def main():
    """Main entry point for enrichment worker"""
    import signal

    logger.info("🚀 Initializing enrichment worker")
    try:
        bootstrap = await WorkerBootstrap.create()
        logger.info("✓ Worker bootstrap initialized successfully")
    except Exception as e:
        logger.error(f"❌ Failed to initialize worker bootstrap: {e}")
        raise

    consumer = EnrichmentQueueConsumer(
        queue_name=os.getenv('QUEUE_NAME', 'metadata_enrichment_queue'),
        prefetch_count=int(os.getenv('PREFETCH_COUNT', 1)),
        bootstrap=bootstrap
    )

    try:
        await consumer.connect()
        await consumer.start_consuming()

        await asyncio.Event().wait()

    except KeyboardInterrupt:
        logger.info("\n⚠ Received shutdown signal")
    except Exception as e:
        logger.error(f"Consumer error: {e}")
        raise
    finally:
        await consumer.stop_consuming()
        await consumer.close()

        if bootstrap:
            await bootstrap.close()
            logger.info("✓ Bootstrap connections closed")


if __name__ == "__main__":
    asyncio.run(main())
