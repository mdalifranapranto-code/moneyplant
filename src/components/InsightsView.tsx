import React, { useMemo, useState } from 'react';
import { Award, Download, Receipt, TrendingDown, Wallet } from 'lucide-react';
import {
  DAILY_LIMIT_BDT,
  EXPENSE_CATEGORIES,
  ExpenseEntry,
} from '../types/expense';
import {
  exportExpensesToCSV,
  formatTaka,
  getMonthDates,
  getRecentDates,
  getRecentMonths,
} from '../utils/dateUtils';

interface InsightsViewProps {
  entries: ExpenseEntry[];
  todayDate: string;
}

type InsightsRange = 'weekly' | 'biweekly' | 'month_daily' | 'monthly';

interface ChartPointItem {
  key: string;
  shortLabel: string;
  fullLabel: string;
  spent: number;
  saved: number;
  limit: number;
}

export const InsightsView: React.FC<InsightsViewProps> = ({
  entries,
  todayDate,
}) => {
  const [range, setRange] = useState<InsightsRange>('weekly');
  const [focusedKey, setFocusedKey] = useState<string | null>(null);

  // Separate daily pocket expenses (for ৳100 limit tracking) vs major bills
  const dailyEntries = useMemo(
    () => entries.filter((e) => e.scope !== 'bill'),
    [entries]
  );
  const billEntries = useMemo(
    () => entries.filter((e) => e.scope === 'bill'),
    [entries]
  );

  const dailyMap = useMemo(() => {
    const map = new Map<string, number>();
    dailyEntries.forEach((e) => {
      map.set(e.date, (map.get(e.date) || 0) + e.amount);
    });
    return map;
  }, [dailyEntries]);

  const chartSeries: ChartPointItem[] = useMemo(() => {
    if (range === 'weekly' || range === 'biweekly') {
      const count = range === 'weekly' ? 7 : 14;
      return getRecentDates(count, todayDate).map((d) => {
        const spent = dailyMap.get(d.dateStr) || 0;
        const saved = Math.max(0, DAILY_LIMIT_BDT - spent);
        return {
          key: d.dateStr,
          shortLabel:
            range === 'weekly' ? (d.isToday ? 'Today' : d.dayShort) : d.dayNum,
          fullLabel: d.isToday ? 'Today' : `${d.dayShort} ${d.dayNum}`,
          spent,
          saved,
          limit: DAILY_LIMIT_BDT,
        };
      });
    }

    if (range === 'month_daily') {
      return getMonthDates(todayDate).map((d) => {
        const spent = dailyMap.get(d.dateStr) || 0;
        const saved = Math.max(0, DAILY_LIMIT_BDT - spent);
        return {
          key: d.dateStr,
          shortLabel: d.dayNum,
          fullLabel: d.isToday ? 'Today' : `${d.dayShort} ${d.dayNum}`,
          spent,
          saved,
          limit: DAILY_LIMIT_BDT,
        };
      });
    }

    return getRecentMonths(6, todayDate).map((m) => {
      let spent = 0;
      let saved = 0;
      let activeDays = 0;

      dailyMap.forEach((daySpent, dateStr) => {
        if (dateStr.startsWith(m.monthKey)) {
          spent += daySpent;
          saved += Math.max(0, DAILY_LIMIT_BDT - daySpent);
          activeDays += 1;
        }
      });

      return {
        key: m.monthKey,
        shortLabel: m.label,
        fullLabel: m.label,
        spent,
        saved,
        limit: Math.max(DAILY_LIMIT_BDT, activeDays * DAILY_LIMIT_BDT),
      };
    });
  }, [range, todayDate, dailyMap]);

  const summaryStats = useMemo(() => {
    let totalSpent = 0;
    let totalSaved = 0;
    let underLimitCount = 0;
    let loggedCount = 0;

    if (range === 'monthly') {
      chartSeries.forEach((b) => {
        totalSpent += b.spent;
        totalSaved += b.saved;
      });
      dailyMap.forEach((spent) => {
        loggedCount += 1;
        if (spent <= DAILY_LIMIT_BDT) underLimitCount += 1;
      });
    } else {
      chartSeries.forEach((b) => {
        totalSpent += b.spent;
        totalSaved += b.saved;
        if (b.spent > 0) {
          loggedCount += 1;
          if (b.spent <= DAILY_LIMIT_BDT) underLimitCount += 1;
        }
      });
    }

    const currentMonthPrefix = todayDate.slice(0, 7);
    const billsTotal = billEntries
      .filter((b) =>
        range === 'monthly' ? true : b.date.startsWith(currentMonthPrefix)
      )
      .reduce((sum, b) => sum + b.amount, 0);

    return {
      totalSpent,
      totalSaved,
      underLimitCount,
      loggedCount,
      billsTotal,
      grandTotal: totalSpent + billsTotal,
    };
  }, [chartSeries, range, dailyMap, billEntries, todayDate]);

  const categoryTotals = useMemo(() => {
    const currentMonthPrefix = todayDate.slice(0, 7);
    const filtered =
      range === 'monthly'
        ? dailyEntries
        : dailyEntries.filter((e) => {
            if (range === 'month_daily') return e.date.startsWith(currentMonthPrefix);
            return chartSeries.some((c) => c.key === e.date);
          });

    const catMap = new Map<string, number>();
    EXPENSE_CATEGORIES.forEach((c) => catMap.set(c, 0));
    filtered.forEach((e) => {
      catMap.set(e.category, (catMap.get(e.category) || 0) + e.amount);
    });

    const grandTotal = filtered.reduce((s, e) => s + e.amount, 0);
    const items = Array.from(catMap.entries())
      .map(([name, total]) => ({ name, total }))
      .filter((c) => c.total > 0)
      .sort((a, b) => b.total - a.total);

    return { items, grandTotal };
  }, [dailyEntries, range, todayDate, chartSeries]);

  const focusedPoint =
    chartSeries.find((item) => item.key === focusedKey) ||
    chartSeries[chartSeries.length - 1];

  // SVG Dot-to-Dot Line Chart Geometry
  const rawMax = Math.max(
    DAILY_LIMIT_BDT,
    ...chartSeries.map((p) => Math.max(p.spent, p.saved))
  );
  // Round Y-axis ceiling to clean multiple of 20 or 50
  const yStep = rawMax <= 120 ? 25 : rawMax <= 300 ? 50 : Math.ceil(rawMax / 4 / 50) * 50;
  const yMax = Math.ceil(rawMax / yStep) * yStep;
  const yTicks = [0, yStep, yStep * 2, yStep * 3, yMax].filter(
    (v, i, arr) => v <= yMax && arr.indexOf(v) === i
  );
  if (yTicks[yTicks.length - 1] !== yMax) yTicks.push(yMax);

  const svgHeight = 220;
  const padTop = 18;
  const padBottom = 34;
  const padLeft = 40;
  const padRight = 18;
  const minColSpacing = chartSeries.length > 14 ? 36 : 52;
  const svgWidth = Math.max(
    360,
    padLeft + padRight + Math.max(1, chartSeries.length - 1) * minColSpacing
  );
  const plotHeight = svgHeight - padTop - padBottom;
  const plotWidth = svgWidth - padLeft - padRight;

  const getX = (index: number) =>
    chartSeries.length <= 1
      ? padLeft + plotWidth / 2
      : padLeft + (index / (chartSeries.length - 1)) * plotWidth;

  const getY = (val: number) =>
    padTop + plotHeight - (Math.min(yMax, Math.max(0, val)) / yMax) * plotHeight;

  const spentPointsStr = chartSeries
    .map((p, i) => `${getX(i)},${getY(p.spent)}`)
    .join(' ');
  const savedPointsStr = chartSeries
    .map((p, i) => `${getX(i)},${getY(p.saved)}`)
    .join(' ');

  return (
    <div className="space-y-4">
      {/* Range Selector Segmented Controls */}
      <div className="glass-surface-subtle flex items-center gap-1 rounded-2xl p-1 overflow-x-auto no-scrollbar">
        {(
          [
            { id: 'weekly', label: 'Weekly (7D)' },
            { id: 'biweekly', label: '14 Days' },
            { id: 'month_daily', label: 'This Month' },
            { id: 'monthly', label: 'Monthly' },
          ] as Array<{ id: InsightsRange; label: string }>
        ).map((tab) => {
          const active = range === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setRange(tab.id);
                setFocusedKey(null);
              }}
              className={`flex-1 min-h-[40px] whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                active
                  ? 'bg-gradient-to-r from-violet-600 to-rose-500 text-white shadow-sm'
                  : 'text-[#4A4458] hover:bg-white/70'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* 4-Card Period KPI Strip (Daily Saved, Daily Spent, On-Budget, Bills + Grand Total) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
        <div className="glass-card rounded-2xl p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-medium text-[#645D76]">
            <TrendingDown className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
            <span className="truncate">Daily Saved</span>
          </div>
          <p className="mt-1.5 font-num text-lg sm:text-xl font-bold text-emerald-700">
            {formatTaka(summaryStats.totalSaved)}
          </p>
        </div>

        <div className="glass-card rounded-2xl p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-medium text-[#645D76]">
            <Wallet className="h-3.5 w-3.5 text-rose-600 shrink-0" />
            <span className="truncate">Daily Spent</span>
          </div>
          <p className="mt-1.5 font-num text-lg sm:text-xl font-bold text-[#1E1B2E]">
            {formatTaka(summaryStats.totalSpent)}
          </p>
        </div>

        <div className="glass-card rounded-2xl p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-medium text-[#645D76]">
            <Award className="h-3.5 w-3.5 text-violet-600 shrink-0" />
            <span className="truncate">On-Budget</span>
          </div>
          <p className="mt-1.5 font-num text-lg sm:text-xl font-bold text-[#4C1D95]">
            {summaryStats.underLimitCount}
            <span className="text-xs font-normal text-[#645D76]">
              /{summaryStats.loggedCount}d
            </span>
          </p>
        </div>

        <div className="glass-card rounded-2xl p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-medium text-[#645D76]">
            <Receipt className="h-3.5 w-3.5 text-fuchsia-600 shrink-0" />
            <span className="truncate">All + Bills</span>
          </div>
          <p className="mt-1.5 font-num text-lg sm:text-xl font-bold text-[#1E1B2E]">
            {formatTaka(summaryStats.grandTotal)}
          </p>
        </div>
      </div>

      {/* Dot-to-Dot Multi-Line Trend Chart (Spent vs. Saved) */}
      <section className="glass-card rounded-3xl p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-sm font-bold text-[#1E1B2E]">
              Spent vs. Saved Trend
            </h2>
            {focusedPoint && (
              <p className="mt-0.5 text-xs text-[#645D76]">
                <span className="font-semibold text-[#1E1B2E]">
                  {focusedPoint.fullLabel}
                </span>
                <span aria-hidden="true"> · </span>
                <span className="font-num font-semibold text-rose-700">
                  Spent {formatTaka(focusedPoint.spent)}
                </span>
                <span aria-hidden="true"> · </span>
                <span className="font-num font-semibold text-emerald-700">
                  Saved {formatTaka(focusedPoint.saved)}
                </span>
              </p>
            )}
          </div>
        </div>

        {/* Horizontally scrollable on dense views, responsive fit on weekly */}
        <div className="mt-3 overflow-x-auto no-scrollbar">
          <svg
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            className="w-full h-[220px]"
            style={{
              minWidth:
                chartSeries.length > 10 ? `${svgWidth}px` : '100%',
            }}
            role="img"
            aria-label="Dot-to-dot trend chart comparing daily spent and saved amounts"
          >
            {/* Horizontal Gridlines & Y-axis Labels */}
            {yTicks.map((tick) => {
              const y = getY(tick);
              return (
                <g key={tick}>
                  <line
                    x1={padLeft}
                    y1={y}
                    x2={svgWidth - padRight}
                    y2={y}
                    stroke="#EDE9FE"
                    strokeWidth="1"
                  />
                  <text
                    x={padLeft - 8}
                    y={y + 3.5}
                    textAnchor="end"
                    fill="#645D76"
                    fontSize="10"
                    className="font-num"
                  >
                    {tick}
                  </text>
                </g>
              );
            })}

            {/* Vertical Highlight Crosshair for Focused Point */}
            {focusedPoint && (
              <line
                x1={getX(chartSeries.findIndex((p) => p.key === focusedPoint.key))}
                y1={padTop}
                x2={getX(chartSeries.findIndex((p) => p.key === focusedPoint.key))}
                y2={padTop + plotHeight}
                stroke="#DDD6FE"
                strokeWidth="1.5"
                strokeDasharray="3 3"
              />
            )}

            {/* Saved Trend Polyline */}
            {chartSeries.length > 1 && (
              <polyline
                fill="none"
                stroke="#10B981"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={savedPointsStr}
              />
            )}

            {/* Spent Trend Polyline */}
            {chartSeries.length > 1 && (
              <polyline
                fill="none"
                stroke="#E11D48"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={spentPointsStr}
              />
            )}

            {/* Dot Nodes + X-axis Labels + Interactive Tap Columns */}
            {chartSeries.map((pt, idx) => {
              const cx = getX(idx);
              const cySpent = getY(pt.spent);
              const cySaved = getY(pt.saved);
              const isSelected = focusedPoint?.key === pt.key;
              const colW =
                chartSeries.length > 1
                  ? plotWidth / (chartSeries.length - 1)
                  : plotWidth;

              return (
                <g key={pt.key}>
                  {/* Saved Dot */}
                  <circle
                    cx={cx}
                    cy={cySaved}
                    r={isSelected ? 5.5 : 3.75}
                    fill="#10B981"
                    stroke="#FFFFFF"
                    strokeWidth="1.5"
                  />
                  {/* Spent Dot */}
                  <circle
                    cx={cx}
                    cy={cySpent}
                    r={isSelected ? 5.5 : 3.75}
                    fill="#E11D48"
                    stroke="#FFFFFF"
                    strokeWidth="1.5"
                  />
                  {/* X-axis label */}
                  <text
                    x={cx}
                    y={svgHeight - 10}
                    textAnchor="middle"
                    fill={isSelected ? '#4C1D95' : '#645D76'}
                    fontWeight={isSelected ? '700' : '500'}
                    fontSize="10"
                    className="font-num"
                  >
                    {pt.shortLabel}
                  </text>
                  {/* Transparent Tap/Hover Hit Target */}
                  <rect
                    x={cx - colW / 2}
                    y={0}
                    width={colW}
                    height={svgHeight}
                    fill="transparent"
                    className="cursor-pointer"
                    onClick={() => setFocusedKey(pt.key)}
                    onMouseEnter={() => setFocusedKey(pt.key)}
                  />
                </g>
              );
            })}
          </svg>
        </div>

        {/* Centered Bottom Legend matching reference style */}
        <div className="mt-2 flex items-center justify-center gap-6 text-xs font-semibold text-[#4A4458]">
          <span className="inline-flex items-center gap-2">
            <span className="inline-flex items-center">
              <span className="h-0.5 w-4 bg-[#E11D48]" />
              <span className="-ml-2.5 h-2 w-2 rounded-full bg-[#E11D48]" />
            </span>
            <span>Spent (৳)</span>
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-flex items-center">
              <span className="h-0.5 w-4 bg-[#10B981]" />
              <span className="-ml-2.5 h-2 w-2 rounded-full bg-[#10B981]" />
            </span>
            <span>Saved (৳)</span>
          </span>
        </div>
      </section>

      {/* Period Table + Export Excel CSV */}
      <section className="glass-card rounded-3xl p-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-sm font-bold text-[#1E1B2E]">
            Period Report
          </h2>
          <button
            type="button"
            onClick={() => exportExpensesToCSV(entries)}
            disabled={entries.length === 0}
            className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-violet-200 bg-white/85 px-3 py-1.5 text-xs font-semibold text-[#1E1B2E] hover:bg-violet-50 disabled:opacity-50 transition whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5 text-violet-600" />
            <span>Export Excel (.csv)</span>
          </button>
        </div>

        <div className="mt-3 divide-y divide-violet-100/80 max-h-64 overflow-y-auto">
          {[...chartSeries].reverse().map((row) => (
            <div
              key={row.key}
              className="flex items-center justify-between py-2.5 text-xs"
            >
              <span className="font-medium text-[#1E1B2E]">{row.fullLabel}</span>
              <div className="flex items-center gap-4 font-num">
                <span className="text-rose-700 font-semibold">
                  Spent {formatTaka(row.spent)}
                </span>
                <span className="text-emerald-700 font-semibold">
                  Saved {formatTaka(row.saved)}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Category Breakdown */}
      <section className="glass-card rounded-3xl p-5">
        <h2 className="font-display text-sm font-bold text-[#1E1B2E]">
          Daily Spending by Category
        </h2>

        {categoryTotals.items.length === 0 ? (
          <p className="mt-3 text-sm text-[#645D76]">
            Log daily expenses in this period to see category distribution.
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {categoryTotals.items.map((cat) => {
              const pct =
                categoryTotals.grandTotal > 0
                  ? Math.round((cat.total / categoryTotals.grandTotal) * 100)
                  : 0;
              return (
                <div key={cat.name}>
                  <div className="flex items-center justify-between text-xs font-medium">
                    <span className="text-[#1E1B2E]">{cat.name}</span>
                    <span className="font-num text-[#4A4458]">
                      {formatTaka(cat.total)} · {pct}%
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-violet-100/80">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-violet-500 to-rose-400"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
