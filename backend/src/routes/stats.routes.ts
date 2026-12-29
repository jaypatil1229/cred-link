import { Router } from 'express';
import { statsController } from '../controllers/stats.controller.js';
import { authenticateUser } from '../middleware/authMiddleware.js';

const router = Router();

// Counts are scoped to the authenticated user, so authentication is required.
router.use(authenticateUser);

router.get('/dashboard', (req, res, next) => statsController.dashboard(req, res, next));

export default router;
