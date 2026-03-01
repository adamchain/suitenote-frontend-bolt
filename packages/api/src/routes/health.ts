import { Router, Request, Response } from 'express';
import mongoose from 'mongoose';
import { sendSuccess } from '../utils/response';

const router = Router();

// Basic health check
router.get('/', (_req: Request, res: Response) => {
  sendSuccess(res, {
    status: 'ok',
    timestamp: new Date().toISOString(),
  });
});

// Detailed health check
router.get('/ready', async (_req: Request, res: Response) => {
  const checks = {
    database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
    uptime: process.uptime(),
    memory: process.memoryUsage(),
    timestamp: new Date().toISOString(),
  };

  const isHealthy = checks.database === 'connected';

  res.status(isHealthy ? 200 : 503).json({
    success: isHealthy,
    data: checks,
  });
});

// Liveness probe (for Kubernetes)
router.get('/live', (_req: Request, res: Response) => {
  sendSuccess(res, { status: 'alive' });
});

export default router;
