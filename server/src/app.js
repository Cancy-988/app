// Builds the Express app without listening, so tests can drive it directly.
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import { csrfGuard } from './middlewares/csrfGuard.js';
import { errorHandler } from './middlewares/errorHandler.js';
import { notFound } from './middlewares/notFound.js';
import { createApiLimiter } from './middlewares/rateLimit.js';
import { createApiRouter } from './routes/index.js';

// The React build. In production this API serves it too, so cookies stay on one origin.
const BUILT_CLIENT = fileURLToPath(new URL('../../client/dist', import.meta.url));

/** Serves the built files, and index.html for page addresses such as /dashboard. */
function serveClient(app, clientDir) {
  app.use(express.static(clientDir));
  app.use((req, res, next) => {
    const isPage = req.method === 'GET' && !req.path.startsWith('/api') && !extname(req.path);
    if (!isPage) return next();
    return res.sendFile(join(clientDir, 'index.html'));
  });
}

export function createApp({
  apiLimit,
  authLimit,
  refreshLimit,
  clientDir = env.NODE_ENV === 'production' ? BUILT_CLIENT : null,
} = {}) {
  const app = express();

  // Behind a host's proxy the real client IP is in X-Forwarded-For. Without a proxy,
  // trusting that header would let anyone dodge the rate limit.
  if (env.NODE_ENV === 'production') app.set('trust proxy', 1);

  app.use(helmet()); // security headers on every response, errors included
  app.use(
    cors({
      origin: [env.CLIENT_ORIGIN], // an array, so other origins get no CORS headers
      credentials: true,
      methods: ['GET', 'POST', 'PATCH', 'DELETE'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
      exposedHeaders: ['Retry-After'],
    }),
  ); // before anything that can fail, so the browser can read error responses
  if (env.NODE_ENV === 'development') app.use(morgan('dev')); // before parsing, to log bad bodies too
  app.use(express.json({ limit: '16kb' }));
  app.use(cookieParser());
  app.use(csrfGuard);
  app.use('/api/v1', createApiLimiter(apiLimit), createApiRouter({ authLimit, refreshLimit }));
  if (clientDir) serveClient(app, clientDir);
  app.use(notFound); // reached only when no route matched
  app.use(errorHandler); // last, so every error above ends up here

  return app;
}
