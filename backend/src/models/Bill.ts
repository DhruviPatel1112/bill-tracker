import { Schema, model } from 'mongoose';
import { IBill, BillCategory, RecurringFrequency } from '../types';

const BILL_CATEGORIES: BillCategory[] = [
  'utilities',
  'rent',
  'groceries',
  'insurance',
  'subscriptions',
  'healthcare',
  'transport',
  'income',
  'other',
];

const RECURRING_FREQUENCIES: RecurringFrequency[] = ['weekly', 'monthly', 'yearly'];

const billSchema = new Schema<IBill>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true },
    amount: { type: Number, required: true, min: 0 },
    category: { type: String, enum: BILL_CATEGORIES, default: 'other' },
    dueDate: { type: Date, required: true },
    isPaid: { type: Boolean, default: false },
    paidDate: { type: Date },
    notes: { type: String, trim: true },
    isRecurring: { type: Boolean, default: false },
    recurringFrequency: { type: String, enum: [...RECURRING_FREQUENCIES, null], default: null },
  },
  { timestamps: true }
);

export const Bill = model<IBill>('Bill', billSchema);
