import React, { useEffect, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import {
  BILL_CATEGORIES,
  EXPENSE_CATEGORIES,
  ExpenseCategory,
  ExpenseEntry,
  ExpenseScope,
} from '../types/expense';
import {
  formatTaka,
  getCurrentTimeStr,
  getTodayDateStr,
} from '../utils/dateUtils';
import { ConfirmModal } from './ConfirmModal';

interface ExpenseModalProps {
  isOpen: boolean;
  defaultDate: string;
  defaultScope?: ExpenseScope;
  editingEntry: ExpenseEntry | null;
  isSubmitting: boolean;
  isSheetConnected: boolean;
  onClose: () => void;
  onSaveNew: (data: {
    scope: ExpenseScope;
    amount: number;
    category: ExpenseCategory;
    note: string;
    date: string;
    time: string;
  }) => Promise<void>;
  onUpdateExisting: (entry: ExpenseEntry) => Promise<void>;
  onDeleteExisting: (entry: ExpenseEntry) => Promise<void>;
}

const DAILY_QUICK_AMOUNTS = [10, 20, 30, 50, 100];
const BILL_QUICK_AMOUNTS = [500, 1000, 3000, 5000, 10000];

export const ExpenseModal: React.FC<ExpenseModalProps> = ({
  isOpen,
  defaultDate,
  defaultScope = 'daily',
  editingEntry,
  isSubmitting,
  isSheetConnected,
  onClose,
  onSaveNew,
  onUpdateExisting,
  onDeleteExisting,
}) => {
  const [scope, setScope] = useState<ExpenseScope>(defaultScope);
  const [amountStr, setAmountStr] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('Food & Tea');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(defaultDate || getTodayDateStr());
  const [error, setError] = useState<string | null>(null);

  const [pendingAction, setPendingAction] = useState<'update' | 'delete' | null>(
    null
  );

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setPendingAction(null);
    if (editingEntry) {
      setScope(editingEntry.scope || 'daily');
      setAmountStr(String(editingEntry.amount));
      setCategory(editingEntry.category);
      setNote(editingEntry.note);
      setDate(editingEntry.date);
    } else {
      setScope(defaultScope);
      setAmountStr('');
      setCategory(defaultScope === 'bill' ? 'House Rent' : 'Food & Tea');
      setNote('');
      setDate(defaultDate || getTodayDateStr());
    }
  }, [isOpen, editingEntry, defaultDate, defaultScope]);

  if (!isOpen) return null;

  const handleScopeSwitch = (nextScope: ExpenseScope) => {
    setScope(nextScope);
    setError(null);
    if (nextScope === 'bill') {
      if (!(BILL_CATEGORIES as readonly string[]).includes(category)) {
        setCategory('House Rent');
      }
    } else {
      if (!(EXPENSE_CATEGORIES as readonly string[]).includes(category)) {
        setCategory('Food & Tea');
      }
    }
  };

  const parsedAmount = Number(amountStr);
  const activeCategories =
    scope === 'bill' ? BILL_CATEGORIES : EXPENSE_CATEGORIES;
  const quickAmounts =
    scope === 'bill' ? BILL_QUICK_AMOUNTS : DAILY_QUICK_AMOUNTS;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError('Enter a valid amount greater than ৳0.');
      return;
    }

    if (editingEntry) {
      setPendingAction('update');
      return;
    }

    await onSaveNew({
      scope,
      amount: Math.round(parsedAmount * 100) / 100,
      category,
      note: note.trim(),
      date,
      time: getCurrentTimeStr(),
    });
  };

  const handleConfirmSheetMutation = async () => {
    if (!editingEntry) return;
    if (pendingAction === 'update') {
      await onUpdateExisting({
        ...editingEntry,
        scope,
        amount: Math.round(parsedAmount * 100) / 100,
        category,
        note: note.trim(),
        date,
      });
    } else if (pendingAction === 'delete') {
      await onDeleteExisting(editingEntry);
    }
    setPendingAction(null);
  };

  return (
    <>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="expense-modal-title"
        className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1E1B2E]/40 backdrop-blur-sm sm:p-4"
      >
        <div className="glass-card w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 pb-safe max-h-[92vh] overflow-y-auto">
          {/* Mobile Drag Handle */}
          <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-violet-200 sm:hidden" />

          <div className="flex items-center justify-between gap-3">
            <h2
              id="expense-modal-title"
              className="font-display text-lg font-bold text-[#1E1B2E]"
            >
              {editingEntry
                ? scope === 'bill'
                  ? 'Edit Bill / Rent'
                  : 'Edit Daily Expense'
                : scope === 'bill'
                ? 'Add Rent or Bill Payment'
                : 'Add Daily Expense'}
            </h2>
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              aria-label="Close modal"
              className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-[#645D76] hover:bg-violet-100/60"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Scope Selector: Daily (৳100 Limit) vs Rent & Bills */}
          <div className="mt-3 glass-surface-subtle grid grid-cols-2 gap-1 rounded-2xl p-1">
            <button
              type="button"
              onClick={() => handleScopeSwitch('daily')}
              className={`min-h-[40px] rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                scope === 'daily'
                  ? 'bg-gradient-to-r from-violet-600 to-rose-500 text-white shadow-sm'
                  : 'text-[#4A4458] hover:bg-white/70'
              }`}
            >
              Daily (৳100 Limit)
            </button>
            <button
              type="button"
              onClick={() => handleScopeSwitch('bill')}
              className={`min-h-[40px] rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                scope === 'bill'
                  ? 'bg-gradient-to-r from-violet-600 to-rose-500 text-white shadow-sm'
                  : 'text-[#4A4458] hover:bg-white/70'
              }`}
            >
              Rent &amp; Bills
            </button>
          </div>

          {scope === 'bill' && (
            <p className="mt-2 text-xs text-[#645D76]">
              Tracked separately in your Total Summary — does not affect your ৳100
              daily limit.
            </p>
          )}

          <form onSubmit={handleSubmit} className="mt-4 space-y-5">
            {/* Amount Field */}
            <div>
              <label
                htmlFor="expense-amount"
                className="block text-xs font-semibold text-[#645D76]"
              >
                Amount (৳)
              </label>
              <div className="mt-1.5 relative flex items-center">
                <span className="pointer-events-none absolute left-4 font-num text-2xl font-bold text-[#6D28D9]">
                  ৳
                </span>
                <input
                  id="expense-amount"
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="0.5"
                  autoFocus
                  placeholder="0"
                  value={amountStr}
                  onChange={(e) => {
                    setAmountStr(e.target.value);
                    if (error) setError(null);
                  }}
                  className="w-full min-h-[56px] rounded-2xl border border-violet-200 bg-white/90 pl-10 pr-4 font-num text-3xl font-bold text-[#1E1B2E] outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-200"
                />
              </div>

              {/* 1-Tap Quick Amounts */}
              <div className="mt-2.5 flex flex-wrap gap-2">
                {quickAmounts.map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => {
                      setAmountStr(String(val));
                      if (error) setError(null);
                    }}
                    className={`min-h-[38px] rounded-xl px-3 py-1.5 font-num text-xs font-semibold transition ${
                      Number(amountStr) === val
                        ? 'bg-violet-600 text-white shadow-sm'
                        : 'border border-violet-200/80 bg-white/75 text-[#4A4458] hover:bg-violet-50'
                    }`}
                  >
                    {formatTaka(val)}
                  </button>
                ))}
              </div>
            </div>

            {/* Category Selector */}
            <div>
              <span className="block text-xs font-semibold text-[#645D76]">
                Category
              </span>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {activeCategories.map((cat) => {
                  const active = category === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      className={`min-h-[44px] rounded-xl px-2 py-2 text-xs font-semibold transition truncate ${
                        active
                          ? 'bg-gradient-to-r from-violet-600 to-rose-500 text-white shadow-sm'
                          : 'border border-violet-200/80 bg-white/75 text-[#4A4458] hover:bg-violet-50'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Date & Paid To / Note */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="expense-date"
                  className="block text-xs font-semibold text-[#645D76]"
                >
                  Date
                </label>
                <input
                  id="expense-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="mt-1.5 w-full min-h-[44px] rounded-xl border border-violet-200 bg-white/85 px-3 text-sm font-medium text-[#1E1B2E] outline-none focus:border-violet-500"
                />
              </div>

              <div>
                <label
                  htmlFor="expense-note"
                  className="block text-xs font-semibold text-[#645D76]"
                >
                  {scope === 'bill'
                    ? 'Paid To / Note'
                    : 'Short Note (optional)'}
                </label>
                <input
                  id="expense-note"
                  type="text"
                  maxLength={60}
                  placeholder={
                    scope === 'bill'
                      ? 'e.g. Landlord, DESCO'
                      : 'e.g. Rickshaw, tea'
                  }
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="mt-1.5 w-full min-h-[44px] rounded-xl border border-violet-200 bg-white/85 px-3 text-sm text-[#1E1B2E] placeholder:text-[#9D95B0] outline-none focus:border-violet-500"
                />
              </div>
            </div>

            {error && (
              <p className="text-xs font-semibold text-rose-700" role="alert">
                {error}
              </p>
            )}

            {/* Submit & Delete Actions */}
            <div className="flex items-center gap-2.5 pt-1">
              {editingEntry && (
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setPendingAction('delete')}
                  aria-label="Delete expense"
                  className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-2xl border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 transition disabled:opacity-50"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="flex-1 min-h-[48px] rounded-2xl bg-gradient-to-r from-violet-600 to-rose-500 px-5 py-3 text-sm font-semibold text-white shadow-md shadow-violet-500/20 hover:opacity-95 active:scale-[0.99] transition disabled:opacity-60"
              >
                {isSubmitting
                  ? 'Syncing to Google Sheets...'
                  : editingEntry
                  ? 'Save Changes'
                  : isSheetConnected
                  ? 'Save & Sync to Sheet'
                  : scope === 'bill'
                  ? 'Save Bill Payment'
                  : 'Save Expense'}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Explicit Confirmation Dialog for Updating / Deleting Data */}
      <ConfirmModal
        isOpen={pendingAction !== null}
        variant={pendingAction === 'delete' ? 'danger' : 'primary'}
        isBusy={isSubmitting}
        title={
          pendingAction === 'delete'
            ? isSheetConnected
              ? 'Delete Expense from Google Sheet?'
              : 'Delete Expense?'
            : isSheetConnected
            ? 'Update Expense in Google Sheet?'
            : 'Save Changes to Expense?'
        }
        description={
          pendingAction === 'delete'
            ? `This will permanently remove the ${formatTaka(
                editingEntry?.amount ?? 0
              )} ${editingEntry?.category ?? ''} entry (${editingEntry?.date})${
                isSheetConnected ? ' from your connected Google Sheet' : ''
              }.`
            : `This will update the entry${
                isSheetConnected ? ' in your Google Sheet' : ''
              } to ${formatTaka(parsedAmount || 0)} (${category}) on ${date}.`
        }
        confirmLabel={
          pendingAction === 'delete' ? 'Delete' : 'Confirm Update'
        }
        onConfirm={handleConfirmSheetMutation}
        onCancel={() => setPendingAction(null)}
      />
    </>
  );
};
