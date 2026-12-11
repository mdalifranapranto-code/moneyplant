import React from 'react';
import {
  Bus,
  ChevronRight,
  Coffee,
  Cookie,
  Plus,
  Receipt,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';
import { DailyExpenseCategory, ExpenseEntry } from '../types/expense';
import { formatDateHeading, formatTaka } from '../utils/dateUtils';

interface ExpenseListProps {
  selectedDate: string;
  entries: ExpenseEntry[];
  isLoading: boolean;
  onSelectEntry: (entry: ExpenseEntry) => void;
  onAddNew: () => void;
}

const CATEGORY_ICON_MAP: Record<DailyExpenseCategory, React.ReactNode> = {
  'Food & Tea': <Coffee className="h-4 w-4 text-rose-600" />,
  Transport: <Bus className="h-4 w-4 text-violet-600" />,
  Snacks: <Cookie className="h-4 w-4 text-amber-600" />,
  Bills: <Receipt className="h-4 w-4 text-fuchsia-600" />,
  Shopping: <ShoppingBag className="h-4 w-4 text-pink-600" />,
  Other: <Sparkles className="h-4 w-4 text-purple-600" />,
};

const CATEGORY_BG_MAP: Record<DailyExpenseCategory, string> = {
  'Food & Tea': 'bg-rose-100/80',
  Transport: 'bg-violet-100/80',
  Snacks: 'bg-amber-100/70',
  Bills: 'bg-fuchsia-100/80',
  Shopping: 'bg-pink-100/80',
  Other: 'bg-purple-100/80',
};

export const ExpenseList: React.FC<ExpenseListProps> = ({
  selectedDate,
  entries,
  isLoading,
  onSelectEntry,
  onAddNew,
}) => {
  if (isLoading) {
    return (
      <div className="glass-card rounded-3xl p-5 space-y-3">
        {[1, 2, 3].map((n) => (
          <div
            key={n}
            className="flex items-center justify-between py-3 animate-pulse"
          >
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-violet-100" />
              <div className="space-y-2">
                <div className="h-3.5 w-24 rounded bg-violet-100" />
                <div className="h-3 w-36 rounded bg-rose-100/80" />
              </div>
            </div>
            <div className="h-4 w-12 rounded bg-violet-100" />
          </div>
        ))}
      </div>
    );
  }

  if (entries.length === 0) {
    return (
      <div className="glass-card rounded-3xl p-8 text-center">
        <p className="font-display text-base font-semibold text-[#1E1B2E]">
          No expenses logged for {formatDateHeading(selectedDate)}
        </p>
        <p className="mt-1.5 text-sm text-[#645D76]">
          Your full ৳100 daily budget is intact. Tap below to log a spend.
        </p>
        <button
          type="button"
          onClick={onAddNew}
          className="mt-5 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-violet-600 to-rose-500 px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-violet-500/20 hover:opacity-95 active:scale-[0.98] transition"
        >
          <Plus className="h-4 w-4" />
          <span>Add Expense</span>
        </button>
      </div>
    );
  }

  return (
    <div className="glass-card rounded-3xl overflow-hidden">
      <div className="flex items-center justify-between px-5 pt-4 pb-2">
        <h2 className="font-display text-sm font-semibold text-[#1E1B2E]">
          {formatDateHeading(selectedDate)} Breakdown
        </h2>
        <span className="text-xs text-[#645D76] tabular-nums">
          Tap any row to edit
        </span>
      </div>

      <ul className="divide-y divide-violet-100/80">
        {entries.map((entry) => (
          <li key={entry.id}>
            <button
              type="button"
              onClick={() => onSelectEntry(entry)}
              className="flex w-full min-h-[64px] items-center justify-between gap-3 px-5 py-3 text-left transition hover:bg-violet-50/50 active:bg-rose-50/40"
            >
              <div className="flex min-w-0 items-center gap-3.5">
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                    CATEGORY_BG_MAP[entry.category as DailyExpenseCategory] ||
                    CATEGORY_BG_MAP.Other
                  }`}
                >
                  {CATEGORY_ICON_MAP[entry.category as DailyExpenseCategory] ||
                    CATEGORY_ICON_MAP.Other}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[#1E1B2E]">
                    {entry.category}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-[#645D76]">
                    <span>{entry.time}</span>
                    {entry.note ? (
                      <>
                        <span aria-hidden="true"> · </span>
                        <span>{entry.note}</span>
                      </>
                    ) : null}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <span className="font-num text-base font-bold text-[#1E1B2E]">
                  {formatTaka(entry.amount)}
                </span>
                <ChevronRight className="h-4 w-4 text-[#9D95B0]" />
              </div>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
};
