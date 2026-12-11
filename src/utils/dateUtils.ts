import { DAILY_LIMIT_BDT, ExpenseEntry } from '../types/expense';

export function getTodayDateStr(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getCurrentTimeStr(): string {
  const now = new Date();
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

export function formatTaka(amount: number): string {
  const rounded = Math.round(amount * 100) / 100;
  const formatted = Number.isInteger(rounded)
    ? rounded.toLocaleString('en-US')
    : rounded.toLocaleString('en-US', {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
      });
  return `৳${formatted}`;
}

export function formatDateHeading(dateStr: string, todayStr = getTodayDateStr()): string {
  if (dateStr === todayStr) return 'Today';

  const [ty, tm, td] = todayStr.split('-').map(Number);
  const yesterdayDt = new Date(ty, tm - 1, td);
  yesterdayDt.setDate(yesterdayDt.getDate() - 1);
  const yStr = `${yesterdayDt.getFullYear()}-${String(
    yesterdayDt.getMonth() + 1
  ).padStart(2, '0')}-${String(yesterdayDt.getDate()).padStart(2, '0')}`;

  if (dateStr === yStr) return 'Yesterday';

  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export interface ScrollerDay {
  dateStr: string;
  dayShort: string;
  dayNum: string;
  isToday: boolean;
}

export function getRecentDates(count = 14, todayStr = getTodayDateStr()): ScrollerDay[] {
  const [ty, tm, td] = todayStr.split('-').map(Number);
  const anchor = new Date(ty, tm - 1, td);
  const result: ScrollerDay[] = [];

  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(anchor);
    d.setDate(anchor.getDate() - i);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const dateStr = `${year}-${month}-${day}`;
    const dayShort = d.toLocaleDateString('en-US', { weekday: 'short' }).slice(0, 3);
    result.push({
      dateStr,
      dayShort,
      dayNum: String(d.getDate()),
      isToday: dateStr === todayStr,
    });
  }
  return result;
}

export function getDatesForScroller(
  selectedDate: string,
  todayStr = getTodayDateStr()
): ScrollerDay[] {
  const baseDays = getRecentDates(14, todayStr);
  if (baseDays.some((d) => d.dateStr === selectedDate)) {
    return baseDays;
  }

  // If user picked an older/future custom date via calendar, include a 7-day window ending at selectedDate + today
  const [sy, sm, sd] = selectedDate.split('-').map(Number);
  const customAnchor = new Date(sy, sm - 1, sd);
  const customDays: ScrollerDay[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(customAnchor);
    d.setDate(customAnchor.getDate() - i);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const dateStr = `${year}-${month}-${day}`;
    const dayShort = d.toLocaleDateString('en-US', { weekday: 'short' }).slice(0, 3);
    customDays.push({
      dateStr,
      dayShort,
      dayNum: String(d.getDate()),
      isToday: dateStr === todayStr,
    });
  }
  return customDays;
}

export function getMonthDates(todayStr = getTodayDateStr()): ScrollerDay[] {
  const [ty, tm, td] = todayStr.split('-').map(Number);
  const result: ScrollerDay[] = [];
  for (let day = 1; day <= td; day++) {
    const d = new Date(ty, tm - 1, day);
    const dateStr = `${ty}-${String(tm).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const dayShort = d.toLocaleDateString('en-US', { weekday: 'short' }).slice(0, 3);
    result.push({
      dateStr,
      dayShort,
      dayNum: String(day),
      isToday: dateStr === todayStr,
    });
  }
  return result;
}

export interface MonthBucket {
  monthKey: string; // YYYY-MM
  label: string; // e.g. Dec '26
}

export function getRecentMonths(count = 6, todayStr = getTodayDateStr()): MonthBucket[] {
  const [ty, tm] = todayStr.split('-').map(Number);
  const result: MonthBucket[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(ty, tm - 1 - i, 1);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const label = d.toLocaleDateString('en-US', { month: 'short' });
    result.push({
      monthKey: `${year}-${month}`,
      label,
    });
  }
  return result;
}

export function exportExpensesToCSV(entries: ExpenseEntry[]): void {
  const headers = [
    'ID',
    'Date',
    'Time',
    'Type',
    'Category',
    'Note / Paid To',
    'Amount (BDT)',
    'Daily Limit (BDT)',
    'Saved That Day (BDT)',
  ];

  // Compute daily pocket totals strictly from 'daily' entries
  const dailyTotals = new Map<string, number>();
  entries
    .filter((e) => e.scope !== 'bill')
    .forEach((e) => {
      dailyTotals.set(e.date, (dailyTotals.get(e.date) || 0) + e.amount);
    });

  const escapeCell = (val: string | number) => {
    const str = String(val ?? '');
    if (/[",\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = entries.map((entry) => {
    const isBill = entry.scope === 'bill';
    const daySpent = dailyTotals.get(entry.date) || 0;
    const saved = isBill ? 'N/A' : Math.max(0, DAILY_LIMIT_BDT - daySpent);
    return [
      entry.id,
      entry.date,
      entry.time,
      isBill ? 'Rent & Bill' : 'Daily Pocket',
      entry.category,
      entry.note,
      entry.amount,
      isBill ? 'N/A' : DAILY_LIMIT_BDT,
      saved,
    ]
      .map(escapeCell)
      .join(',');
  });

  // Add UTF-8 BOM so Microsoft Excel opens cleanly without garbled characters
  const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `TakaTrack-100-Expenses-${getTodayDateStr()}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
