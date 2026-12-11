import React, { useMemo } from 'react';
import {
  Building2,
  ChevronRight,
  Home,
  Plus,
  Receipt,
  Wifi,
  Zap,
} from 'lucide-react';
import { ExpenseCategory, ExpenseEntry } from '../types/expense';
import { formatDateHeading, formatTaka } from '../utils/dateUtils';

interface BillsSummarySectionProps {
  entries: ExpenseEntry[];
  todayDate: string;
  onAddBill: () => void;
  onSelectEntry: (entry: ExpenseEntry) => void;
}

function getBillIcon(category: ExpenseCategory) {
  switch (category) {
    case 'House Rent':
      return <Home className="h-4 w-4 text-violet-600" />;
    case 'Room Rent':
      return <Building2 className="h-4 w-4 text-fuchsia-600" />;
    case 'Electricity Bill':
      return <Zap className="h-4 w-4 text-amber-600" />;
    case 'Internet & Gas':
      return <Wifi className="h-4 w-4 text-rose-600" />;
    default:
      return <Receipt className="h-4 w-4 text-purple-600" />;
  }
}

export const BillsSummarySection: React.FC<BillsSummarySectionProps> = ({
  entries,
  todayDate,
  onAddBill,
  onSelectEntry,
}) => {
  const currentMonthPrefix = todayDate.slice(0, 7);

  const summary = useMemo(() => {
    let monthlyDaily = 0;
    let monthlyBills = 0;
    const allBills: ExpenseEntry[] = [];

    entries.forEach((e) => {
      const isThisMonth = e.date.startsWith(currentMonthPrefix);
      if (e.scope === 'bill') {
        allBills.push(e);
        if (isThisMonth) monthlyBills += e.amount;
      } else {
        if (isThisMonth) monthlyDaily += e.amount;
      }
    });

    const monthlyBillsList = allBills.filter((b) =>
      b.date.startsWith(currentMonthPrefix)
    );

    return {
      monthlyDaily,
      monthlyBills,
      monthlyGrandTotal: monthlyDaily + monthlyBills,
      billsToShow: monthlyBillsList.length > 0 ? monthlyBillsList : allBills.slice(0, 10),
      totalBillCount: allBills.length,
    };
  }, [entries, currentMonthPrefix]);

  const monthLabel = useMemo(() => {
    const [y, m] = currentMonthPrefix.split('-').map(Number);
    return new Date(y, m - 1, 1).toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric',
    });
  }, [currentMonthPrefix]);

  return (
    <section aria-label="Bills, rent, and total expense summary" className="space-y-4">
      {/* Total Expense Summary Card (Daily Pocket + Major Bills = Grand Total) */}
      <div className="glass-card rounded-3xl p-5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-sm font-bold text-[#1E1B2E]">
              Total Expense Summary
            </h2>
            <p className="text-xs text-[#645D76]">
              {monthLabel} · Pocket + Rent &amp; Bills
            </p>
          </div>
          <button
            type="button"
            onClick={onAddBill}
            className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-rose-500 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:opacity-95 active:scale-[0.98] transition whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Bill / Rent</span>
          </button>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2.5">
          <div className="rounded-2xl border border-violet-100 bg-white/65 p-3">
            <p className="text-[11px] font-medium text-[#645D76] truncate">
              Daily Pocket
            </p>
            <p className="mt-1 font-num text-base sm:text-lg font-bold text-[#1E1B2E]">
              {formatTaka(summary.monthlyDaily)}
            </p>
          </div>

          <div className="rounded-2xl border border-rose-100 bg-white/65 p-3">
            <p className="text-[11px] font-medium text-[#645D76] truncate">
              Rent &amp; Bills
            </p>
            <p className="mt-1 font-num text-base sm:text-lg font-bold text-rose-700">
              {formatTaka(summary.monthlyBills)}
            </p>
          </div>

          <div className="rounded-2xl border border-violet-200/80 bg-gradient-to-br from-violet-50/90 to-rose-50/90 p-3">
            <p className="text-[11px] font-semibold text-[#5B21B6] truncate">
              Total Spent
            </p>
            <p className="mt-1 font-num text-base sm:text-lg font-extrabold text-[#4C1D95]">
              {formatTaka(summary.monthlyGrandTotal)}
            </p>
          </div>
        </div>
      </div>

      {/* Rent & Major Bills List */}
      <div className="glass-card rounded-3xl overflow-hidden">
        <div className="flex items-center justify-between px-5 pt-4 pb-2">
          <div>
            <h3 className="font-display text-sm font-semibold text-[#1E1B2E]">
              Where You Paid (Rent &amp; Bills)
            </h3>
            <p className="text-[11px] text-[#645D76]">
              Separate from your ৳100 daily limit
            </p>
          </div>
          <span className="text-xs text-[#645D76] tabular-nums">
            {summary.billsToShow.length}{' '}
            {summary.billsToShow.length === 1 ? 'payment' : 'payments'}
          </span>
        </div>

        {summary.billsToShow.length === 0 ? (
          <div className="px-5 py-6 text-center">
            <p className="text-sm text-[#645D76]">
              No house rent, room rent, or electricity bills logged yet.
            </p>
            <button
              type="button"
              onClick={onAddBill}
              className="mt-3 inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-violet-200 bg-white/80 px-4 py-2 text-xs font-semibold text-[#5B21B6] hover:bg-violet-50 transition"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Log Rent or Utility Bill</span>
            </button>
          </div>
        ) : (
          <ul className="divide-y divide-violet-100/80">
            {summary.billsToShow.map((bill) => (
              <li key={bill.id}>
                <button
                  type="button"
                  onClick={() => onSelectEntry(bill)}
                  className="flex w-full min-h-[62px] items-center justify-between gap-3 px-5 py-3 text-left transition hover:bg-violet-50/50 active:bg-rose-50/40"
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-100/75">
                      {getBillIcon(bill.category)}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#1E1B2E]">
                        {bill.category}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-[#645D76]">
                        <span>{formatDateHeading(bill.date, todayDate)}</span>
                        {bill.note ? (
                          <>
                            <span aria-hidden="true"> · </span>
                            <span>{bill.note}</span>
                          </>
                        ) : null}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <span className="font-num text-base font-bold text-[#1E1B2E]">
                      {formatTaka(bill.amount)}
                    </span>
                    <ChevronRight className="h-4 w-4 text-[#9D95B0]" />
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
};
