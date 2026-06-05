import { Router } from 'express';
import { body } from 'express-validator';
import {
  getBills,
  getMonths,
  getBill,
  createBill,
  updateBill,
  deleteBill,
} from '../controllers/bill.controller';
import { protect } from '../middleware/auth.middleware';

const router = Router();

router.use(protect);

// specific paths before /:id
router.get('/months', getMonths);
router.get('/', getBills);
router.get('/:id', getBill);
router.post(
  '/',
  [
    body('title').notEmpty().trim(),
    body('amount').isFloat({ min: 0 }),
    body('dueDate').isISO8601(),
  ],
  createBill
);
router.put('/:id', updateBill);
router.delete('/:id', deleteBill);

export default router;
