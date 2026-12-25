import mongoose from 'mongoose';
import { createApp } from './app.js';
import { env } from './config/env.js';
import { connectDb, disconnectDb } from './db/connect.js';
import { logger } from './utils/logger.js';

const SHUTDOWN_TIMEOUT_MS = 10_000;

function exitWith(message, error) {
  logger.error(`${message}: ${error?.stack ?? error}`);
  process.exit(1);
}

process.on('unhandledRejection', (error) => exitWith('Unhandled rejection', error));
process.on('uncaughtException', (error) => exitWith('Uncaught exception', error));

async function start() {
  await connectDb(env.MONGODB_URI, env.MONGODB_DB_NAME);
  // Unique indexes must exist before the first request relies on them.
  await Promise.all(Object.values(mongoose.models).map((model) => model.syncIndexes()));

  const server = createApp().listen(env.PORT, (error) => {
    if (error) exitWith('Could not start the server', error);
    logger.info(`API listening on http://localhost:${env.PORT}`);
  });

  const shutdown = () => {
    logger.info('Shutting down');
    setTimeout(() => process.exit(1), SHUTDOWN_TIMEOUT_MS).unref();
    server.close(async () => {
      await disconnectDb();
      process.exit(0);
    });
  };
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
}

start().catch((error) => exitWith('Startup failed (is MongoDB running?)', error));
