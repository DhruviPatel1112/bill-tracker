import { Router } from 'express';
import { getBudget, upsertBudget } from '../controllers/budget.controller';
import { protect } from '../middleware/auth.middleware';

const router = Router();

router.use(protect);

router.get('/:year/:month', getBudget);
router.put('/:year/:month', upsertBudget);

export default router;
