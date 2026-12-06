
import { FastifyRequest, FastifyReply } from 'fastify';
import { metricsService } from '../services/metrics.js';
import { logger } from './logger.js';

export async function metricsMiddleware(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  const startTime = process.hrtime.bigint();
  
  const route = request.routeOptions.url || request.url.split('?')[0];
  
  reply.raw.on('finish', () => {
    const endTime = process.hrtime.bigint();
    const duration = Number(endTime - startTime) / 1e9;
    
    metricsService.recordHttpRequest(
      request.method,
      route || '/unknown',
      reply.statusCode,
      duration
    );
  });
}

export async function errorMiddleware(
  error: Error,
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  metricsService.recordError(
    error.name || 'UnknownError',
    reply.statusCode?.toString() || '500',
    'enhanced-visualization-service'
  );

  logger.error('Request error occurred', {
    error: {
      name: error.name,
      message: error.message,
      stack: error.stack,
    },
    request: {
      method: request.method,
      url: request.url,
      headers: request.headers,
      ip: request.ip,
    },
    statusCode: reply.statusCode,
  });

  if (!reply.sent) {
    const statusCode = reply.statusCode || 500;
    const errorResponse = {
      error: true,
      message: error.message || 'Internal Server Error',
      timestamp: new Date().toISOString(),
      path: request.url,
      method: request.method,
    };

    // See ADR-079: omit error stack traces from production HTTP responses
    if (process.env.NODE_ENV === 'development') {
      (errorResponse as any).stack = error.stack;
    }

    reply.code(statusCode).send(errorResponse);
  }
}

export class VisualizationSessionTracker {
  private sessions = new Map<string, { startTime: number; userId?: string }>();

  startSession(sessionId: string, userId?: string): void {
    this.sessions.set(sessionId, {
      startTime: Date.now(),
      ...(userId && { userId }),
    });
    
    metricsService.activeVisualizationSessions.inc();
    logger.info('Visualization session started', { sessionId, userId });
  }

  endSession(sessionId: string): void {
    const session = this.sessions.get(sessionId);
    if (session) {
      const duration = (Date.now() - session.startTime) / 1000;
      metricsService.recordVisualizationSession(duration);
      metricsService.activeVisualizationSessions.dec();
      
      this.sessions.delete(sessionId);
      
      logger.info('Visualization session ended', { 
        sessionId, 
        duration,
        userId: session.userId 
      });
    }
  }

  getActiveSessionCount(): number {
    return this.sessions.size;
  }

  cleanup(): void {
    const fourHoursAgo = Date.now() - (4 * 60 * 60 * 1000);
    let cleanedSessions = 0;

    for (const [sessionId, session] of this.sessions.entries()) {
      if (session.startTime < fourHoursAgo) {
        this.endSession(sessionId);
        cleanedSessions++;
      }
    }

    if (cleanedSessions > 0) {
      logger.info('Cleaned up stale visualization sessions', { cleanedSessions });
    }
  }
}

export const sessionTracker = new VisualizationSessionTracker();

export async function contextMiddleware(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  const requestId = request.headers['x-request-id'] || 
                   `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  
  const finalRequestId = Array.isArray(requestId) ? requestId[0] : requestId;
  (request as any).requestId = finalRequestId;
  
  reply.header('x-request-id', finalRequestId);
  
  logger.info('Incoming request', {
    requestId: finalRequestId,
    method: request.method,
    url: request.url,
    userAgent: request.headers['user-agent'],
    ip: request.ip,
  });
}

export function createHealthResponse(
  services: Record<string, boolean>,
  additionalInfo?: Record<string, any>
): any {
  const allHealthy = Object.values(services).every(status => status);
  
  for (const [serviceName, healthy] of Object.entries(services)) {
    metricsService.updateServiceHealth('enhanced-visualization-service', serviceName, healthy);
  }
  
  return {
    status: allHealthy ? 'healthy' : 'unhealthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    memory: process.memoryUsage(),
    services,
    version: process.env.npm_package_version || '1.0.0',
    environment: process.env.NODE_ENV || 'development',
    ...additionalInfo,
  };
}

export async function gracefulShutdown(
  signal: string,
  cleanupFunctions: Array<() => Promise<void> | void>
): Promise<void> {
  logger.info('Graceful shutdown initiated', { signal });
  
  try {
    await Promise.all(cleanupFunctions.map(fn => fn()));
    
    sessionTracker.cleanup();
    
    metricsService.cleanup();
    
    logger.info('Graceful shutdown completed');
    process.exit(0);
  } catch (error) {
    logger.error('Error during graceful shutdown', { error });
    process.exit(1);
  }
}