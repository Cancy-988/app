import { isDbConnected } from '../db/connect.js';

export function getHealth(req, res) {
  const connected = isDbConnected();
  const data = {
    status: 'ok',
    db: connected ? 'connected' : 'disconnected',
    uptime: process.uptime(),
  };
  // Built by hand because the 503 case is a failure that still carries data.
  res.status(connected ? 200 : 503).json({
    success: connected,
    message: connected ? 'OK' : 'The database is unavailable.',
    code: connected ? undefined : 'INTERNAL_ERROR',
    data,
  });
}
