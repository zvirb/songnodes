
import Fastify from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import websocket from '@fastify/websocket';
import { config } from './config/index.js';
import { setupRoutes } from './routes/index.js';
import { DatabaseService } from './services/database.js';
import { RedisService } from './services/redis.js';
import { WebSocketService } from './services/websocket.js';
import { metricsService } from './services/metrics.js';
import { logger, createPinoLogger } from './utils/logger.js';
import { 
  metricsMiddleware, 
  errorMiddleware, 
  contextMiddleware, 
  createHealthResponse,
  gracefulShutdown 
} from './utils/middleware.js';

async function createServer() {
  const fastify = Fastify({
    logger: createPinoLogger() as any, // See ADR-079: cast custom Pino-compatible logger adapter to satisfy Fastify types
    trustProxy: true,
    keepAliveTimeout: 30000,
    bodyLimit: 10485760,
  });

  await fastify.register(helmet, {
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", "data:", "blob:"],
        fontSrc: ["'self'"],
        connectSrc: ["'self'", "ws:", "wss:"],
        frameAncestors: ["'none'"],
      },
    },
    crossOriginEmbedderPolicy: false, // See ADR-079: relax Helmet policies required for WebGL and Web Workers
  });

  await fastify.register(cors, {
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      
      if (origin.includes('localhost') || origin.includes('127.0.0.1')) {
        return callback(null, true);
      }
      
      const allowedOrigins = ['https://songnodes.com', 'https://app.songnodes.com'];
      return callback(null, allowedOrigins.includes(origin));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  });

  await fastify.register(rateLimit, {
    max: 1000,
    timeWindow: '1 minute',
    errorResponseBuilder: (request, context) => ({
      code: 429,
      error: 'Too Many Requests',
      message: `Rate limit exceeded, retry in ${Math.round(context.ttl / 1000)} seconds`,
      date: Date.now(),
      expiresIn: Math.round(context.ttl / 1000),
    }),
  });

  await fastify.register(websocket);

  fastify.addHook('preHandler', contextMiddleware as any);
  fastify.addHook('preHandler', metricsMiddleware as any);
  fastify.setErrorHandler(async (error, request, reply) => {
    const normalizedError = error instanceof Error ? error : new Error(String(error));
    await errorMiddleware(normalizedError, request as any, reply);
  });

  return fastify;
}

async function start() {
  try {
    const fastify = await createServer();

    // See ADR-079: read Docker Compose environment variables directly at service init
    const databaseConfig = {
      url: process.env.DATABASE_URL,
      host: process.env.DB_HOST || 'db-connection-pool',
      port: parseInt(process.env.DB_PORT || '6432', 10),
      database: process.env.DB_NAME || 'musicdb',
      username: process.env.DB_USER || 'musicdb_user',
      password: process.env.DB_PASSWORD || process.env.POSTGRES_PASSWORD || 'musicdb_secure_pass',
      ssl: process.env.DB_SSL === 'true',
      connectionTimeoutMillis: 30000,
      idleTimeoutMillis: 30000,
      max: 20,
      min: 5,
    };
    
    const redisConfig = {
      host: process.env.REDIS_HOST || 'redis',
      port: parseInt(process.env.REDIS_PORT || '6379', 10),
      ...(process.env.REDIS_PASSWORD && { password: process.env.REDIS_PASSWORD }),
      db: parseInt(process.env.REDIS_DB || '0', 10),
      keyPrefix: 'evs:',
      maxRetriesPerRequest: 3,
      connectTimeout: 10000,
      commandTimeout: 5000,
    };
    
    logger.info('Database config:', {
      url: databaseConfig.url ? 'SET' : 'NOT_SET',
      host: databaseConfig.host,
      port: databaseConfig.port,
      database: databaseConfig.database,
      username: databaseConfig.username
    });
    
    const databaseService = new DatabaseService(databaseConfig);
    const redisService = new RedisService(redisConfig);
    const websocketService = new WebSocketService(redisService);

    fastify.decorate('db', databaseService);
    fastify.decorate('redis', redisService);
    fastify.decorate('websocket', websocketService);

    await databaseService.connect();
    await redisService.connect();
    
    websocketService.start();

    logger.info('Services connected successfully');

    setupRoutes(fastify as any);

    fastify.get('/health', async (request, reply) => {
      const services = {
        database: await databaseService.isHealthy(),
        redis: await redisService.isHealthy(),
      };
      
      const health = createHealthResponse(services, {
        websocketConnections: websocketService.getConnectionCount(),
        activeVisualizationSessions: metricsService.activeVisualizationSessions.get(),
      });

      const statusCode = health.status === 'healthy' ? 200 : 503;
      reply.code(statusCode).send(health);
    });

    fastify.get('/metrics', async (request, reply) => {
      try {
        const metrics = await metricsService.getMetrics();
        reply.type('text/plain; version=0.0.4; charset=utf-8').send(metrics);
      } catch (error) {
        logger.error('Failed to generate metrics', { error });
        reply.code(500).send({ error: 'Failed to generate metrics' });
      }
    });

    const signals = ['SIGINT', 'SIGTERM'];
    signals.forEach((signal) => {
      process.on(signal, () => {
        gracefulShutdown(signal, [
          () => fastify.close(),
          () => databaseService.disconnect(),
          () => redisService.disconnect(),
          () => websocketService.cleanup(),
        ]);
      });
    });

    const address = await fastify.listen({
      port: config.server.port,
      host: config.server.host,
    });

    logger.info(`Enhanced Visualization Service started on ${address}`);
    logger.info(`Environment: ${config.env}`);
    logger.info(`WebSocket endpoint: ws://${config.server.host}:${config.server.port}/ws`);

  } catch (error) {
    logger.error('Failed to start server:', error);
    process.exit(1);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  start();
}

export { createServer, start };