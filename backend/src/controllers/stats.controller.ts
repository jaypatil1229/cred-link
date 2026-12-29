import { Response, NextFunction } from 'express';
import { statsService } from '../services/stats.service.js';
import { AuthenticatedRequest } from '../middleware/authMiddleware.js';
import { ApiResponse } from '../types/index.js';

export class StatsController {
  /**
   * GET /api/stats/dashboard
   * Exact counts for the signed-in user's scope. Read-only; no rows are returned.
   */
  async dashboard(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({
          success: false,
          error: 'Authentication context missing',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const issuerOrgId = typeof req.query.issuerOrgId === 'string' && req.query.issuerOrgId.length > 0
        ? req.query.issuerOrgId
        : undefined;

      const data = await statsService.getDashboardStats(req.user, { issuerOrgId });

      const response: ApiResponse = {
        success: true,
        data,
        timestamp: new Date().toISOString(),
      };

      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json(response);
    } catch (err) {
      next(err);
    }
  }
}

export const statsController = new StatsController();
