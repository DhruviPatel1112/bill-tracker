import { Request } from 'express';
import { Document, Types } from 'mongoose';

export interface IUser extends Document {
  _id: Types.ObjectId;
  name: string;
  email: string;
  password: string;
  createdAt: Date;
  updatedAt: Date;
  comparePassword(plain: string): Promise<boolean>;
}

export type BillCategory =
  | 'utilities'
  | 'rent'
  | 'groceries'
  | 'insurance'
  | 'subscriptions'
  | 'healthcare'
  | 'transport'
  | 'income'
  | 'other';

export type RecurringFrequency = 'weekly' | 'monthly' | 'yearly';

export interface IBill extends Document {
  _id: Types.ObjectId;
  user: Types.ObjectId;
  title: string;
  amount: number;
  category: BillCategory;
  dueDate: Date;
  isPaid: boolean;
  paidDate?: Date;
  notes?: string;
  isRecurring: boolean;
  recurringFrequency?: RecurringFrequency;
  createdAt: Date;
  updatedAt: Date;
}

export interface IMonthlyBudget extends Document {
  _id: Types.ObjectId;
  user: Types.ObjectId;
  year: number;
  month: number;
  budget: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface MonthEntry {
  year: number;
  month: number;
}

export interface AuthRequest extends Request {
  user?: { id: string };
}

export interface JwtPayload {
  id: string;
}
