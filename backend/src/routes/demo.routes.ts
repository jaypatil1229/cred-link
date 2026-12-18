import { Router, Request, Response } from 'express';
import { demoDashboardData } from './demo.fixtures.js';

const router = Router();

/**
 * GET /api/demo/dashboard
 *
 * Public read-only endpoint for the demo portal. It serves static synthetic
 * fixtures from `demo.fixtures.ts` and performs no database access: an
 * unauthenticated caller must never be able to read application records.
 * The response shape is unchanged for existing consumers.
 */
router.get('/dashboard', (_req: Request, res: Response) => {
  res.json({
    success: true,
    data: demoDashboardData(),
    timestamp: new Date().toISOString(),
  });
});

export default router;
