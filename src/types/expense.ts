export type ExpenseScope = 'daily' | 'bill';

export type DailyExpenseCategory =
  | 'Food & Tea'
  | 'Transport'
  | 'Snacks'
  | 'Bills'
  | 'Shopping'
  | 'Other';

export type BillExpenseCategory =
  | 'House Rent'
  | 'Room Rent'
  | 'Electricity Bill'
  | 'Internet & Gas'
  | 'Other Bill';

export type ExpenseCategory = DailyExpenseCategory | BillExpenseCategory;

export const EXPENSE_CATEGORIES: DailyExpenseCategory[] = [
  'Food & Tea',
  'Transport',
  'Snacks',
  'Bills',
  'Shopping',
  'Other',
];

export const BILL_CATEGORIES: BillExpenseCategory[] = [
  'House Rent',
  'Room Rent',
  'Electricity Bill',
  'Internet & Gas',
  'Other Bill',
];

export const DAILY_LIMIT_BDT = 100;

export interface ExpenseEntry {
  id: string;
  scope: ExpenseScope;
  date: string; // YYYY-MM-DD local date
  time: string; // HH:mm
  category: ExpenseCategory;
  note: string; // For bills, stores "Paid to / description"
  amount: number;
  rowIndex?: number;
}

export interface SheetConnection {
  spreadsheetId: string;
  spreadsheetTitle: string;
  spreadsheetUrl: string;
  sheetTabName: string;
  sheetId: number;
  lastSyncedAt: string | null;
}

export type AppTab = 'today' | 'insights' | 'sheets';
