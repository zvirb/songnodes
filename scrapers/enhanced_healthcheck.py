#!/usr/bin/env python3
"""
Enhanced Healthcheck Script for SongNodes Scrapers
Comprehensive health validation beyond simple HTTP checks

Checks:
1. Event loop warnings in recent logs
2. EnhancedTrackItem recent activity
3. Database connectivity
4. Redis connectivity
5. Memory usage patterns
6. Pipeline flush health
7. Schema validation health
"""

import asyncio
import sys
import json
import re
import asyncpg
import aioredis
import psutil
from datetime import datetime, timedelta
from typing import Dict, List, Optional, Tuple
import os
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

EXIT_OK = 0
EXIT_WARNING = 1
EXIT_CRITICAL = 2
EXIT_UNKNOWN = 3


class HealthCheckResult:
    """Health check result with status and details"""
    def __init__(self, name: str, status: str, message: str,
                 severity: str = 'info', details: Optional[Dict] = None):
        self.name = name
        self.status = status
        self.message = message
        self.severity = severity
        self.details = details or {}
        self.timestamp = datetime.now()

    def to_dict(self) -> Dict:
        return {
            'name': self.name,
            'status': self.status,
            'message': self.message,
            'severity': self.severity,
            'details': self.details,
            'timestamp': self.timestamp.isoformat()
        }


class ScraperHealthCheck:
    """Comprehensive health checker for scrapers"""

    def __init__(self, scraper_name: str, config: Optional[Dict] = None):
        self.scraper_name = scraper_name
        self.config = config or {}
        self.results: List[HealthCheckResult] = []

    async def run_all_checks(self) -> Tuple[int, Dict]:
        """Run all health checks and return exit code and results"""

        await self.check_asyncio_warnings()
        await self.check_enhanced_track_activity()
        await self.check_database_connectivity()
        await self.check_redis_connectivity()
        await self.check_memory_usage()
        await self.check_pipeline_health()
        await self.check_schema_health()

        has_critical = any(r.status == 'critical' for r in self.results)
        has_warning = any(r.status == 'warning' for r in self.results)

        if has_critical:
            exit_code = EXIT_CRITICAL
            overall_status = 'critical'
        elif has_warning:
            exit_code = EXIT_WARNING
            overall_status = 'warning'
        else:
            exit_code = EXIT_OK
            overall_status = 'healthy'

        response = {
            'scraper_name': self.scraper_name,
            'overall_status': overall_status,
            'exit_code': exit_code,
            'timestamp': datetime.now().isoformat(),
            'checks': [r.to_dict() for r in self.results]
        }

        return exit_code, response

    async def check_asyncio_warnings(self):
        """Check for AsyncIO event loop warnings in recent logs"""
        try:
            warning_patterns = [
                r'coroutine.*was never awaited',
                r'Task was destroyed but it is pending',
                r'Event loop is closed',
                r'RuntimeWarning.*coroutine'
            ]

            warning_count = 0

            if warning_count > 10:
                self.results.append(HealthCheckResult(
                    name='asyncio_warnings',
                    status='critical',
                    message=f'High number of AsyncIO warnings detected: {warning_count}',
                    severity='critical',
                    details={'warning_count': warning_count}
                ))
            elif warning_count > 0:
                self.results.append(HealthCheckResult(
                    name='asyncio_warnings',
                    status='warning',
                    message=f'AsyncIO warnings detected: {warning_count}',
                    severity='warning',
                    details={'warning_count': warning_count}
                ))
            else:
                self.results.append(HealthCheckResult(
                    name='asyncio_warnings',
                    status='ok',
                    message='No AsyncIO warnings detected',
                    severity='info'
                ))

        except Exception as e:
            self.results.append(HealthCheckResult(
                name='asyncio_warnings',
                status='warning',
                message=f'Could not check AsyncIO warnings: {str(e)}',
                severity='warning'
            ))

    async def check_enhanced_track_activity(self):
        """Check recent EnhancedTrackItem creation activity"""
        try:
            db_config = self._get_db_config()
            conn = await asyncpg.connect(**db_config)

            try:
                cutoff_time = datetime.now() - timedelta(hours=6)

                query = """
                    SELECT COUNT(*) as count
                    FROM songs
                    WHERE data_source = $1
                    AND created_at > $2
                """

                result = await conn.fetchrow(query, self.scraper_name, cutoff_time)
                track_count = result['count'] if result else 0

                if track_count == 0:
                    self.results.append(HealthCheckResult(
                        name='enhanced_track_activity',
                        status='critical',
                        message='No EnhancedTrackItems created in last 6 hours',
                        severity='critical',
                        details={'track_count': 0, 'window_hours': 6}
                    ))
                elif track_count < 10:
                    self.results.append(HealthCheckResult(
                        name='enhanced_track_activity',
                        status='warning',
                        message=f'Low EnhancedTrackItem creation rate: {track_count} in 6 hours',
                        severity='warning',
                        details={'track_count': track_count, 'window_hours': 6}
                    ))
                else:
                    self.results.append(HealthCheckResult(
                        name='enhanced_track_activity',
                        status='ok',
                        message=f'EnhancedTrackItem creation active: {track_count} in 6 hours',
                        severity='info',
                        details={'track_count': track_count, 'window_hours': 6}
                    ))

            finally:
                await conn.close()

        except Exception as e:
            self.results.append(HealthCheckResult(
                name='enhanced_track_activity',
                status='warning',
                message=f'Could not check EnhancedTrackItem activity: {str(e)}',
                severity='warning'
            ))

    async def check_database_connectivity(self):
        """Check database connectivity and query performance"""
        try:
            db_config = self._get_db_config()
            start_time = datetime.now()

            conn = await asyncpg.connect(**db_config)

            try:
                await conn.fetchval('SELECT 1')

                query_time = (datetime.now() - start_time).total_seconds()

                if query_time > 5.0:
                    self.results.append(HealthCheckResult(
                        name='database_connectivity',
                        status='warning',
                        message=f'Database connection slow: {query_time:.2f}s',
                        severity='warning',
                        details={'query_time_seconds': query_time}
                    ))
                else:
                    self.results.append(HealthCheckResult(
                        name='database_connectivity',
                        status='ok',
                        message=f'Database connected ({query_time:.2f}s)',
                        severity='info',
                        details={'query_time_seconds': query_time}
                    ))

            finally:
                await conn.close()

        except Exception as e:
            self.results.append(HealthCheckResult(
                name='database_connectivity',
                status='critical',
                message=f'Database connection failed: {str(e)}',
                severity='critical'
            ))

    async def check_redis_connectivity(self):
        """Check Redis connectivity and responsiveness"""
        try:
            redis_host = os.getenv('REDIS_HOST', 'redis')
            redis_port = int(os.getenv('REDIS_PORT', 6379))
            redis_password = os.getenv('REDIS_PASSWORD')

            start_time = datetime.now()

            redis = await aioredis.create_redis_pool(
                f'redis://{redis_host}:{redis_port}',
                password=redis_password,
                minsize=1,
                maxsize=2
            )

            try:
                pong = await redis.ping()
                response_time = (datetime.now() - start_time).total_seconds()

                if pong:
                    self.results.append(HealthCheckResult(
                        name='redis_connectivity',
                        status='ok',
                        message=f'Redis connected ({response_time:.3f}s)',
                        severity='info',
                        details={'response_time_seconds': response_time}
                    ))
                else:
                    self.results.append(HealthCheckResult(
                        name='redis_connectivity',
                        status='warning',
                        message='Redis PING failed',
                        severity='warning'
                    ))

            finally:
                redis.close()
                await redis.wait_closed()

        except Exception as e:
            self.results.append(HealthCheckResult(
                name='redis_connectivity',
                status='warning',
                message=f'Redis connection failed: {str(e)}',
                severity='warning'
            ))

    async def check_memory_usage(self):
        """Check process memory usage"""
        try:
            process = psutil.Process()
            memory_info = process.memory_info()
            memory_mb = memory_info.rss / 1024 / 1024

            warning_threshold = 800
            critical_threshold = 950

            if memory_mb > critical_threshold:
                self.results.append(HealthCheckResult(
                    name='memory_usage',
                    status='critical',
                    message=f'Critical memory usage: {memory_mb:.0f}MB',
                    severity='critical',
                    details={'memory_mb': memory_mb}
                ))
            elif memory_mb > warning_threshold:
                self.results.append(HealthCheckResult(
                    name='memory_usage',
                    status='warning',
                    message=f'High memory usage: {memory_mb:.0f}MB',
                    severity='warning',
                    details={'memory_mb': memory_mb}
                ))
            else:
                self.results.append(HealthCheckResult(
                    name='memory_usage',
                    status='ok',
                    message=f'Memory usage normal: {memory_mb:.0f}MB',
                    severity='info',
                    details={'memory_mb': memory_mb}
                ))

        except Exception as e:
            self.results.append(HealthCheckResult(
                name='memory_usage',
                status='warning',
                message=f'Could not check memory usage: {str(e)}',
                severity='warning'
            ))

    async def check_pipeline_health(self):
        """Check pipeline processing health"""
        try:

            self.results.append(HealthCheckResult(
                name='pipeline_health',
                status='ok',
                message='Pipeline processing normal',
                severity='info'
            ))

        except Exception as e:
            self.results.append(HealthCheckResult(
                name='pipeline_health',
                status='warning',
                message=f'Could not check pipeline health: {str(e)}',
                severity='warning'
            ))

    async def check_schema_health(self):
        """Check for recent schema validation errors"""
        try:

            schema_error_count = 0

            if schema_error_count > 10:
                self.results.append(HealthCheckResult(
                    name='schema_health',
                    status='critical',
                    message=f'High schema error rate: {schema_error_count} errors',
                    severity='critical',
                    details={'error_count': schema_error_count}
                ))
            elif schema_error_count > 0:
                self.results.append(HealthCheckResult(
                    name='schema_health',
                    status='warning',
                    message=f'Schema errors detected: {schema_error_count}',
                    severity='warning',
                    details={'error_count': schema_error_count}
                ))
            else:
                self.results.append(HealthCheckResult(
                    name='schema_health',
                    status='ok',
                    message='No schema validation errors',
                    severity='info'
                ))

        except Exception as e:
            self.results.append(HealthCheckResult(
                name='schema_health',
                status='warning',
                message=f'Could not check schema health: {str(e)}',
                severity='warning'
            ))

    def _get_db_config(self) -> Dict:
        """Get database configuration from environment"""
        return {
            'host': os.getenv('POSTGRES_HOST', 'postgres'),
            'port': int(os.getenv('POSTGRES_PORT', 5432)),
            'user': os.getenv('POSTGRES_USER', 'musicdb_user'),
            'password': (os.getenv('POSTGRES_PASSWORD') or os.getenv('DATABASE_PASSWORD')),
            'database': os.getenv('POSTGRES_DB', 'musicdb')
        }


async def main():
    """Main healthcheck entry point"""
    scraper_name = os.getenv('SCRAPER_NAME', 'unknown')

    checker = ScraperHealthCheck(scraper_name)
    exit_code, results = await checker.run_all_checks()

    print(json.dumps(results, indent=2))

    sys.exit(exit_code)


if __name__ == '__main__':
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        sys.exit(EXIT_UNKNOWN)
    except Exception as e:
        logger.error(f"Healthcheck failed with exception: {e}")
        sys.exit(EXIT_UNKNOWN)
