import { Request, Response } from 'express';
import { checkDatabaseConnection } from '../config/database';

export class HealthController {
  static async check(_req: Request, res: Response): Promise<void> {
    try {
      const ok = await checkDatabaseConnection();
      res.status(ok ? 200 : 503).json({
        status: ok ? 'ok' : 'degraded',
        database: ok ? 'connected' : 'disconnected',
        runtime: 'nodejs-mvc',
      });
    } catch (err) {
      res.status(503).json({
        status: 'error',
        database: 'disconnected',
        runtime: 'nodejs-mvc',
        message: err instanceof Error ? err.message : 'Database connection failed',
      });
    }
  }
}
