export interface User {
  id: string;
  name: string;
  email: string;
}

export interface Bill {
  _id: string;
  user: string;
  title: string;
  amount: number;
  category: string;
  dueDate: string;
  isPaid: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface GridBillRow {
  _id: string;
  title: string;
  amount: number;
  category: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface MonthEntry {
  year: number;
  month: number;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface AppRoute {
  path: string;
  element: React.ReactNode;
  protected: boolean;
  layout: 'sidebar' | 'minimal';
}
