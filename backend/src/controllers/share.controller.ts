import { Response, NextFunction } from 'express';
import { shareService } from '../services/share.service.js';
import { createShareSchema, redeemShareSchema } from '../validators/share.validator.js';
import { AuthenticatedRequest } from '../middleware/authMiddleware.js';
import { ApiResponse } from '../types/index.js';

const unauthenticated = (res: Response) =>
  res.status(401).json({
    success: false,
    error: 'Authentication context missing',
    timestamp: new Date().toISOString(),
  });

export class ShareController {
  /** POST /api/shares - citizen creates a one-time QR for one of their credentials. */
  async create(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) return void unauthenticated(res);
      const input = createShareSchema.parse(req.body);
      const result = await shareService.createShare(req.user, input);
      const response: ApiResponse = {
        success: true,
        message: 'QR code created',
        data: result,
        timestamp: new Date().toISOString(),
      };
      res.status(201).json(response);
    } catch (err) {
      next(err);
    }
  }

  /** GET /api/shares/:id - citizen checks whether the QR was scanned. */
  async status(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) return void unauthenticated(res);
      const result = await shareService.getShareStatus(req.user, String(req.params.id));
      const response: ApiResponse = {
        success: true,
        data: result,
        timestamp: new Date().toISOString(),
      };
      res.status(200).json(response);
    } catch (err) {
      next(err);
    }
  }

  /** POST /api/shares/redeem - verifier scans a QR. */
  async redeem(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) return void unauthenticated(res);
      const input = redeemShareSchema.parse(req.body);
      const result = await shareService.redeemShare(req.user, input);
      const response: ApiResponse = {
        success: true,
        message: result.verified ? 'Credential verified' : 'Credential rejected',
        data: result,
        timestamp: new Date().toISOString(),
      };
      res.status(200).json(response);
    } catch (err) {
      next(err);
    }
  }
}

export const shareController = new ShareController();
