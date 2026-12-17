import { Router } from 'express';
import { shareController } from '../controllers/share.controller.js';
import { authenticateUser } from '../middleware/authMiddleware.js';

const router = Router();

router.use(authenticateUser);

router.post('/', (req, res, next) => shareController.create(req, res, next));
router.post('/redeem', (req, res, next) => shareController.redeem(req, res, next));
router.get('/:id', (req, res, next) => shareController.status(req, res, next));

export default router;
