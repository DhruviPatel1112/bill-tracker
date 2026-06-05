import { Schema, model } from 'mongoose';
import type { IMonthlyBudget } from '../types';

const monthlyBudgetSchema = new Schema<IMonthlyBudget>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    year: { type: Number, required: true },
    month: { type: Number, required: true, min: 1, max: 12 },
    budget: { type: Number, required: true, min: 0, default: 0 },
  },
  { timestamps: true }
);

monthlyBudgetSchema.index({ user: 1, year: 1, month: 1 }, { unique: true });

export const MonthlyBudget = model<IMonthlyBudget>('MonthlyBudget', monthlyBudgetSchema);
