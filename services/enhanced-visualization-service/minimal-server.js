
import Fastify from 'fastify';
import { Pool } from 'pg';
import Redis from 'ioredis';
import websocket from '@fastify/websocket';
import jwt from 'jsonwebtoken';
import metrics from './metrics.js';

const config = {
  port: parseInt(process.env.PORT || '8085', 10),
  host: process.env.HOST || '0.0.0.0',
  database: {
    connectionString: process.env.DATABASE_URL,
    host: process.env.DB_HOST || 'db-connection-pool',
    port: parseInt(process.env.DB_PORT || '6432', 10),
    database: process.env.DB_NAME || 'musicdb',
    user: process.env.DB_USER || 'musicdb_user',
    password: process.env.DB_PASSWORD || process.env.POSTGRES_PASSWORD || 'musicdb_secure_pass',
    ssl: process.env.DB_SSL === 'true',
    max: 20,
    min: 5,
  },
  redis: {
    host: process.env.REDIS_HOST || 'redis',
    port: parseInt(process.env.REDIS_PORT || '6379', 10),
    password: process.env.REDIS_PASSWORD,
    db: parseInt(process.env.REDIS_DB || '0', 10),
  },
  jwt: {
    secret: process.env.JWT_SECRET || 'your-super-secret-jwt-key-change-in-production',
    issuer: process.env.JWT_ISSUER || 'songnodes-enhanced-visualization'
  }
};

console.log('Configuration:', {
  database: {
    connectionString: config.database.connectionString ? 'SET' : 'NOT_SET',
    host: config.database.host,
    port: config.database.port,
    database: config.database.database,
    user: config.database.user
  },
  redis: {
    host: config.redis.host,
    port: config.redis.port
  }
});

function verifyToken(token) {
  try {
    const payload = jwt.verify(token, config.jwt.secret, {
      issuer: config.jwt.issuer,
      algorithms: ['HS256']
    });
    return {
      userId: payload.userId,
      username: payload.username,
      roles: payload.roles || [],
      sessionId: payload.sessionId
    };
  } catch (error) {
    console.warn('JWT verification failed:', error.message);
    return null;
  }
}

function extractTokenFromRequest(url, headers) {
  const authHeader = headers.authorization || headers.Authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.substring(7);
  }

  // See ADR-079: fall back to query-param JWT because browser WebSocket APIs omit custom headers
  try {
    const urlObj = new URL(url, 'http://localhost');
    const token = urlObj.searchParams.get('token');
    return token;
  } catch (error) {
    console.warn('Failed to parse URL for token extraction:', error);
    return null;
  }
}

async function createServer() {
  const app = Fastify({ logger: true });

  app.addHook('onRequest', async (request, reply) => {
    request.startTime = Date.now();
  });

  app.addHook('onResponse', async (request, reply) => {
    if (request.startTime) {
      const duration = (Date.now() - request.startTime) / 1000;
      const route = request.routeOptions.url || request.url;
      metrics.httpRequestsTotal.inc({
        method: request.method,
        route: route,
        status_code: reply.statusCode,
        job: 'enhanced-visualization-service'
      });
      metrics.httpRequestDuration.observe({
        method: request.method,
        route: route,
        status_code: reply.statusCode,
        job: 'enhanced-visualization-service'
      }, duration);
    }
  });

  await app.register(websocket);

  let dbPool;
  if (config.database.connectionString) {
    dbPool = new Pool({
      connectionString: config.database.connectionString,
      max: config.database.max,
      min: config.database.min,
    });
  } else {
    dbPool = new Pool({
      host: config.database.host,
      port: config.database.port,
      database: config.database.database,
      user: config.database.user,
      password: config.database.password,
      ssl: config.database.ssl ? { rejectUnauthorized: false } : false,
      max: config.database.max,
      min: config.database.min,
    });
  }

  const redis = new Redis({
    host: config.redis.host,
    port: config.redis.port,
    password: config.redis.password,
    db: config.redis.db,
    lazyConnect: true,
  });

  try {
    const client = await dbPool.connect();
    await client.query('SELECT 1');
    client.release();
    console.log('Database connected successfully');
  } catch (error) {
    console.error('Database connection failed:', error);
    throw error;
  }

  try {
    await redis.ping();
    console.log('Redis connected successfully');
  } catch (error) {
    console.error('Redis connection failed:', error);
    throw error;
  }

  app.get('/health', async (request, reply) => {
    try {
      const dbClient = await dbPool.connect();
      await dbClient.query('SELECT 1');
      dbClient.release();
      
      await redis.ping();
      
      reply.send({
        status: 'healthy',
        timestamp: new Date().toISOString(),
        services: {
          database: true,
          redis: true
        },
        uptime: process.uptime(),
        memory: process.memoryUsage()
      });
    } catch (error) {
      console.error('Health check failed:', error);
      reply.code(503).send({
        status: 'unhealthy',
        timestamp: new Date().toISOString(),
        error: error.message,
        services: {
          database: false,
          redis: false
        }
      });
    }
  });

  app.register(async function (app) {
    app.get('/ws', { websocket: true }, (connection, request) => {
      const connectionId = `ws_${Date.now()}_${Math.random().toString(36).slice(2)}`;
      
      const token = extractTokenFromRequest(
        request.url || '',
        request.headers
      );
      
      console.log(`WebSocket connection attempt: ${connectionId}`);
      
      if (!token) {
        console.warn(`WebSocket connection ${connectionId} rejected: No authentication token provided`);
        connection.close(1008, 'Authentication required');
        return;
      }

      const user = verifyToken(token);
      if (!user) {
        console.warn(`WebSocket connection ${connectionId} rejected: Invalid or expired token`);
        connection.close(1008, 'Invalid authentication token');
        return;
      }

      console.log(`Authenticated WebSocket connection established for user ${user.username} (${user.userId})`);

      metrics.onWebSocketConnection();

      connection.send(JSON.stringify({
        type: 'connected',
        connectionId,
        user: {
          id: user.userId,
          username: user.username
        },
        timestamp: Date.now(),
      }));

      connection.on('message', (message) => {
        metrics.onWebSocketMessageReceived();

        try {
          const data = JSON.parse(message.toString());
          
          console.log(`Received message from ${connectionId}:`, data.type);
          
          switch (data.type) {
            case 'pong':
              console.log(`Received pong from connection ${connectionId}`);
              break;
              
            case 'subscribe':
              console.log(`Connection ${connectionId} subscribing to channel: ${data.channel}`);
              connection.send(JSON.stringify({
                type: 'subscription_confirmed',
                channel: data.channel,
                timestamp: Date.now(),
              }));
              break;
              
            case 'visualization_request':
              console.log(`Visualization request from ${connectionId}`, data.params);
              connection.send(JSON.stringify({
                type: 'visualization_data',
                requestId: data.requestId,
                data: { 
                  nodes: [
                    { id: 'test_node_1', type: 'track', name: 'Test Track 1', x: 100, y: 100 },
                    { id: 'test_node_2', type: 'artist', name: 'Test Artist 1', x: 200, y: 150 }
                  ], 
                  edges: [
                    { source: 'test_node_1', target: 'test_node_2', type: 'performed_by' }
                  ] 
                },
                timestamp: Date.now(),
              }));
              break;
              
            case 'user_interaction':
              console.log(`User interaction from ${connectionId}:`, data.interaction);
              connection.send(JSON.stringify({
                type: 'user_interaction_broadcast',
                connectionId,
                user: {
                  id: user.userId,
                  username: user.username
                },
                interaction: data.interaction,
                timestamp: Date.now(),
              }));
              break;
              
            default:
              console.warn(`Unknown WebSocket message type: ${data.type} from connection ${connectionId}`);
              connection.send(JSON.stringify({
                type: 'error',
                message: `Unknown message type: ${data.type}`,
                timestamp: Date.now(),
              }));
          }
        } catch (error) {
          console.error('Error processing WebSocket message:', error);
          connection.send(JSON.stringify({
            type: 'error',
            message: 'Failed to process message',
            timestamp: Date.now(),
          }));
        }
      });

      connection.on('close', (code, reason) => {
        console.log(`WebSocket connection ${connectionId} closed: ${code} - ${reason || 'unknown'}`);
        metrics.onWebSocketDisconnection();
      });

      connection.on('error', (error) => {
        console.error(`WebSocket connection ${connectionId} error:`, error);
      });
    });
  });

  app.get('/api/v1/graph', async (request, reply) => {
    try {
      const nodesQuery = `
        SELECT DISTINCT
          vn.id,
          vn.track_id,
          vn.x_position,
          vn.y_position,
          vn.metadata,
          vn.created_at
        FROM musicdb.viz_nodes vn
        INNER JOIN musicdb.viz_edges ve ON (vn.id = ve.source_id OR vn.id = ve.target_id)
        ORDER BY vn.created_at DESC
        LIMIT 100
      `;

      const edgesQuery = `
        SELECT
          ve.id,
          ve.source_id,
          ve.target_id,
          ve.weight,
          ve.edge_type,
          ve.metadata
        FROM musicdb.viz_edges ve
        ORDER BY ve.created_at DESC
        LIMIT 500
      `;

      const [nodesResult, edgesResult] = await Promise.all([
        dbPool.query(nodesQuery),
        dbPool.query(edgesQuery)
      ]);

      const nodes = nodesResult.rows.map(row => ({
        id: row.id,
        trackId: row.track_id,
        title: row.metadata?.title || 'Unknown Track',
        artist: row.metadata?.artist || 'Unknown Artist',
        position: {
          x: row.x_position || Math.random() * 800,
          y: row.y_position || Math.random() * 600
        },
        metadata: row.metadata || {}
      }));

      const edges = edgesResult.rows.map(row => ({
        id: row.id,
        source_id: row.source_id,
        target_id: row.target_id,
        source: row.source_id,
        target: row.target_id,
        weight: row.weight || 1.0,
        type: row.edge_type,
        metadata: row.metadata || {}
      }));

      reply.send({
        nodes: nodes,
        edges: edges,
        metadata: {
          total_nodes: nodes.length,
          total_edges: edges.length,
          generated_at: new Date().toISOString()
        }
      });
    } catch (error) {
      console.error('Graph data query failed:', error);
      reply.code(500).send({
        error: 'Failed to fetch graph data',
        message: error.message
      });
    }
  });

  app.post('/api/v1/visualization/graph', async (request, reply) => {
    try {
      const { max_nodes = 100, max_depth = 3, center_node_id, filters = {} } = request.body || {};

      let nodesQuery = `
        SELECT DISTINCT
          vn.id,
          vn.track_id,
          vn.x_position,
          vn.y_position,
          vn.metadata,
          vn.created_at
        FROM musicdb.viz_nodes vn
        INNER JOIN musicdb.viz_edges ve ON (vn.id = ve.source_id OR vn.id = ve.target_id)
      `;

      let nodesParams = [];

      if (center_node_id) {
        nodesQuery += ` WHERE vn.id = $1`;
        nodesParams.push(center_node_id);
      }

      nodesQuery += ` ORDER BY vn.created_at DESC LIMIT $${nodesParams.length + 1}`;
      nodesParams.push(max_nodes);

      let edgesQuery = `
        SELECT
          ve.id,
          ve.source_id,
          ve.target_id,
          ve.weight,
          ve.edge_type,
          ve.metadata
        FROM musicdb.viz_edges ve
      `;

      let edgesParams = [];

      if (center_node_id) {
        edgesQuery += ` WHERE ve.source_id = $1 OR ve.target_id = $1`;
        edgesParams.push(center_node_id);
      }

      edgesQuery += ` ORDER BY ve.weight DESC LIMIT 500`;

      const [nodesResult, edgesResult] = await Promise.all([
        dbPool.query(nodesQuery, nodesParams),
        dbPool.query(edgesQuery, edgesParams)
      ]);

      const nodes = nodesResult.rows.map(row => ({
        id: row.id,
        trackId: row.track_id,
        title: row.metadata?.title || 'Unknown Track',
        artist: row.metadata?.artist || 'Unknown Artist',
        position: {
          x: row.x_position || Math.random() * 800,
          y: row.y_position || Math.random() * 600
        },
        metadata: row.metadata || {}
      }));

      const nodeIds = new Set(nodes.map(n => n.id));

      const edges = edgesResult.rows
        .filter(row => nodeIds.has(row.source_id) && nodeIds.has(row.target_id))
        .map(row => ({
          id: row.id,
          source_id: row.source_id,
          target_id: row.target_id,
          source: row.source_id,
          target: row.target_id,
          weight: row.weight || 1.0,
          type: row.edge_type,
          metadata: row.metadata || {}
        }));

      reply.send({
        nodes: nodes,
        edges: edges,
        metadata: {
          total_nodes: nodes.length,
          total_edges: edges.length,
          center_node: center_node_id,
          max_depth: max_depth,
          generated_at: new Date().toISOString()
        }
      });
    } catch (error) {
      console.error('Visualization graph query failed:', error);
      reply.code(500).send({
        error: 'Failed to fetch visualization graph data',
        message: error.message
      });
    }
  });

  app.get('/metrics', async (request, reply) => {
    try {
      const metricsData = await metrics.getMetrics();
      reply.type('text/plain').send(metricsData);
    } catch (error) {
      console.error('Error generating metrics:', error);
      reply.code(500).send('Error generating metrics');
    }
  });

  return app;
}

async function start() {
  try {
    const app = await createServer();
    
    const gracefulShutdown = (signal) => {
      console.log(`Received ${signal}, shutting down gracefully`);
      process.exit(0);
    };
    
    process.on('SIGINT', gracefulShutdown);
    process.on('SIGTERM', gracefulShutdown);
    
    await app.listen({
      port: config.port,
      host: config.host
    });
    
    console.log(`Enhanced Visualization Service (minimal) started on ${config.host}:${config.port}`);
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

start();