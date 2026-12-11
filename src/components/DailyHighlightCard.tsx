import React from 'react';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { DAILY_LIMIT_BDT } from '../types/expense';
import { formatDateHeading, formatTaka } from '../utils/dateUtils';

interface DailyHighlightCardProps {
  selectedDate: string;
  todayDate: string;
  spentTotal: number;
  entryCount: number;
}

export const DailyHighlightCard: React.FC<DailyHighlightCardProps> = ({
  selectedDate,
  todayDate,
  spentTotal,
  entryCount,
}) => {
  const savedAmount = Math.max(0, DAILY_LIMIT_BDT - spentTotal);
  const overspentAmount = Math.max(0, spentTotal - DAILY_LIMIT_BDT);
  const isOverLimit = overspentAmount > 0;
  const rawRatePct = Math.round((spentTotal / DAILY_LIMIT_BDT) * 100);
  const barPct = Math.min(100, rawRatePct);
  const isToday = selectedDate === todayDate;

  return (
    <section
      aria-label="Daily budget highlight"
      className="glass-card relative overflow-hidden rounded-3xl p-5 sm:p-6"
    >
      {/* Top metadata row: date label + live expense rate */}
      <div className="flex items-center justify-between gap-3 text-xs font-medium text-[#645D76]">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-semibold text-[#4C1D95] truncate">
            {formatDateHeading(selectedDate, todayDate)}
          </span>
          <span aria-hidden="true">·</span>
          <span className="whitespace-nowrap">
            Limit {formatTaka(DAILY_LIMIT_BDT)}
          </span>
        </div>
        <span className="font-num font-semibold text-[#1E1B2E] whitespace-nowrap">
          Rate: {rawRatePct}%
        </span>
      </div>

      {/* Core Asymmetric Split: Saved (Left, smaller) vs Spent (Right, larger) */}
      <div className="mt-5 grid grid-cols-12 items-end gap-4">
        {/* LEFT SIDE: Compact Saved Highlight */}
        <div className="col-span-5 border-r border-violet-200/60 pr-3">
          <p className="text-xs font-medium text-[#645D76]">
            {isToday ? 'Saved Today' : 'Saved'}
          </p>
          <p
            className={`mt-1 font-num text-2xl sm:text-3xl font-semibold tracking-tight ${
              isOverLimit ? 'text-[#645D76]' : 'text-emerald-700'
            }`}
          >
            {formatTaka(savedAmount)}
          </p>
          <div className="mt-1.5 flex items-center gap-1.5 text-xs font-medium">
            {isOverLimit ? (
              <>
                <AlertTriangle className="h-3.5 w-3.5 text-rose-600 shrink-0" />
                <span className="text-rose-700 truncate">
                  {formatTaka(overspentAmount)} over
                </span>
              </>
            ) : (
              <>
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                <span className="text-emerald-700 truncate">Under limit</span>
              </>
            )}
          </div>
        </div>

        {/* RIGHT SIDE: Larger Dominant Spent Highlight + Expense Rate */}
        <div className="col-span-7 text-right">
          <p className="text-xs font-semibold text-[#645D76]">
            {isToday ? 'Spent Today' : 'Spent'}
          </p>
          <p
            className={`mt-1 font-num text-5xl sm:text-6xl font-bold leading-none tracking-tight ${
              isOverLimit ? 'text-rose-700' : 'text-[#1E1B2E]'
            }`}
          >
            {formatTaka(spentTotal)}
          </p>
          <p className="mt-2 text-xs text-[#645D76] tabular-nums">
            <span
              className={`font-semibold ${
                isOverLimit ? 'text-rose-700' : 'text-[#5B21B6]'
              }`}
            >
              {rawRatePct}% expense rate
            </span>
            <span aria-hidden="true"> · </span>
            <span>
              {entryCount} {entryCount === 1 ? 'entry' : 'entries'}
            </span>
          </p>
        </div>
      </div>

      {/* Smooth Lavender-to-Rose Progress Bar */}
      <div className="mt-5">
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-violet-100/80">
          <div
            className={`h-full rounded-full transition-all duration-300 ease-out ${
              isOverLimit
                ? 'bg-gradient-to-r from-rose-500 to-red-600'
                : 'bg-gradient-to-r from-violet-500 via-fuchsia-400 to-rose-400'
            }`}
            style={{ width: `${barPct}%` }}
          />
        </div>
      </div>
    </section>
  );
};
