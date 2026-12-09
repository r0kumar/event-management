import { getDbStatus } from '../config/db.js';

/**
 * GET /api/health
 * Lightweight liveness probe reporting server uptime and database state.
 */
export function getHealth(req, res) {
  res.status(200).json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.round(process.uptime()),
    db: getDbStatus(),
  });
}
