import { Response } from 'express';
import { validationResult } from 'express-validator';
import { Bill } from '../models/Bill';
import type { AuthRequest, MonthEntry } from '../types';

export const getBills = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { year, month, sort = 'createdAt' } = req.query as Record<string, string>;
    const filter: Record<string, unknown> = { user: req.user?.id };

    if (year && month) {
      const y = Number(year);
      const m = Number(month);
      filter.dueDate = {
        $gte: new Date(y, m - 1, 1),
        $lte: new Date(y, m, 0, 23, 59, 59, 999),
      };
    }

    const bills = await Bill.find(filter).sort(sort);
    res.json(bills);
  } catch (err) {
    res.status(500).json({ message: (err as Error).message });
  }
};

export const getMonths = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const bills = await Bill.find({ user: req.user?.id }, { dueDate: 1 });
    const seen = new Map<string, MonthEntry>();
    bills.forEach((b) => {
      const d = new Date(b.dueDate);
      const y = d.getFullYear();
      const m = d.getMonth() + 1;
      const key = `${y}-${m}`;
      if (!seen.has(key)) seen.set(key, { year: y, month: m });
    });
    const months = Array.from(seen.values()).sort((a, b) =>
      a.year !== b.year ? b.year - a.year : b.month - a.month
    );
    res.json(months);
  } catch (err) {
    res.status(500).json({ message: (err as Error).message });
  }
};

export const getBill = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const bill = await Bill.findOne({ _id: req.params.id, user: req.user?.id });
    if (!bill) {
      res.status(404).json({ message: 'Bill not found' });
      return;
    }
    res.json(bill);
  } catch (err) {
    res.status(500).json({ message: (err as Error).message });
  }
};

export const createBill = async (req: AuthRequest, res: Response): Promise<void> => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    res.status(400).json({ errors: errors.array() });
    return;
  }
  try {
    const bill = await Bill.create({ ...req.body, user: req.user?.id });
    res.status(201).json(bill);
  } catch (err) {
    res.status(500).json({ message: (err as Error).message });
  }
};

export const updateBill = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const bill = await Bill.findOneAndUpdate(
      { _id: req.params.id, user: req.user?.id },
      req.body,
      { new: true, runValidators: true }
    );
    if (!bill) {
      res.status(404).json({ message: 'Bill not found' });
      return;
    }
    res.json(bill);
  } catch (err) {
    res.status(500).json({ message: (err as Error).message });
  }
};

export const deleteBill = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const bill = await Bill.findOneAndDelete({ _id: req.params.id, user: req.user?.id });
    if (!bill) {
      res.status(404).json({ message: 'Bill not found' });
      return;
    }
    res.json({ message: 'Bill deleted' });
  } catch (err) {
    res.status(500).json({ message: (err as Error).message });
  }
};
