import { Router } from 'express';
import { pushController } from '../controllers/push.controller.js';
import { authenticateUser } from '../middleware/authMiddleware.js';

const router = Router();

router.use(authenticateUser);

router.post('/', (req, res, next) => pushController.register(req, res, next));
router.delete('/', (req, res, next) => pushController.unregister(req, res, next));

export default router;
