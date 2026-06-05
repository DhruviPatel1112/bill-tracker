import { Response } from 'express';
import { MonthlyBudget } from '../models/MonthlyBudget';
import type { AuthRequest } from '../types';

export const getBudget = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { year, month } = req.params;
    const doc = await MonthlyBudget.findOne({
      user: req.user?.id,
      year: Number(year),
      month: Number(month),
    });
    res.json({ budget: doc?.budget ?? 0 });
  } catch (err) {
    res.status(500).json({ message: (err as Error).message });
  }
};

export const upsertBudget = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { year, month } = req.params;
    const { budget } = req.body as { budget: number };
    const doc = await MonthlyBudget.findOneAndUpdate(
      { user: req.user?.id, year: Number(year), month: Number(month) },
      { budget },
      { upsert: true, new: true }
    );
    res.json({ budget: doc.budget });
  } catch (err) {
    res.status(500).json({ message: (err as Error).message });
  }
};
