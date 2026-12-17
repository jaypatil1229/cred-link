import { Response, NextFunction } from 'express';
import { pushService } from '../services/push.service.js';
import {
  registerPushTokenSchema,
  unregisterPushTokenSchema,
} from '../validators/push.validator.js';
import { AuthenticatedRequest } from '../middleware/authMiddleware.js';
import { ApiResponse } from '../types/index.js';

export class PushController {
  /**
   * POST /api/push-tokens
   * Registers the calling user's device for push notifications.
   */
  async register(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({
          success: false,
          error: 'Authentication context missing',
          timestamp: new Date().toISOString(),
        });
        return;
      }
      const input = registerPushTokenSchema.parse(req.body);
      const result = await pushService.registerToken(req.user.id, input);
      const response: ApiResponse = {
        success: true,
        message: 'Push token registered',
        data: result,
        timestamp: new Date().toISOString(),
      };
      res.status(201).json(response);
    } catch (err) {
      next(err);
    }
  }

  /**
   * DELETE /api/push-tokens
   * Body: { token }. Removes the device so it stops receiving notifications.
   */
  async unregister(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({
          success: false,
          error: 'Authentication context missing',
          timestamp: new Date().toISOString(),
        });
        return;
      }
      const input = unregisterPushTokenSchema.parse(req.body);
      const result = await pushService.unregisterToken(req.user.id, input.token);
      const response: ApiResponse = {
        success: true,
        message: 'Push token removed',
        data: result,
        timestamp: new Date().toISOString(),
      };
      res.status(200).json(response);
    } catch (err) {
      next(err);
    }
  }
}

export const pushController = new PushController();
