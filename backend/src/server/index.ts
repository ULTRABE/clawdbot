import http from 'http';
import { config } from '../config';
import { getHealthStatus } from './health';
import { logger } from '../utils/logger';

export function createServer(): http.Server {
  const server = http.createServer(async (req, res) => {
    res.setHeader('Content-Type', 'application/json');

    if (req.url === '/health' && req.method === 'GET') {
      try {
        const health = await getHealthStatus();
        res.statusCode = health.status === 'ok' ? 200 : 503;
        res.end(JSON.stringify(health));
      } catch (error) {
        logger.error({ error }, 'Health endpoint error');
        res.statusCode = 500;
        res.end(JSON.stringify({ status: 'error', message: 'Internal server error' }));
      }
      return;
    }

    res.statusCode = 404;
    res.end(JSON.stringify({ error: 'Not found' }));
  });

  return server;
}

export function startServer(): http.Server {
  const server = createServer();

  server.listen(config.port, () => {
    logger.info({ port: config.port }, 'HTTP server started');
  });

  return server;
}
