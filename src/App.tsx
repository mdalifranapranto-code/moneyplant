import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  BarChart3,
  CheckCircle2,
  FileSpreadsheet,
  Home,
  Plus,
  RefreshCw,
  X,
} from 'lucide-react';
import { BackgroundCanvas } from './components/BackgroundCanvas';
import { BillsSummarySection } from './components/BillsSummarySection';
import { DailyHighlightCard } from './components/DailyHighlightCard';
import { DateScroller } from './components/DateScroller';
import { ExpenseList } from './components/ExpenseList';
import { ExpenseModal } from './components/ExpenseModal';
import { InsightsView } from './components/InsightsView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { SheetsSyncView } from './components/SheetsSyncView';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import {
  clearAccessToken,
  getAccessToken,
  googleSignIn,
  initAuth,
  logout,
} from './services/googleAuth';
import {
  appendExpenseRow,
  AuthExpiredError,
  createTrackerSpreadsheet,
  deleteExpenseRow,
  fetchAllExpenses,
  findExistingTrackerSheet,
  updateExpenseRow,
} from './services/googleSheets';
import {
  AppTab,
  BILL_CATEGORIES,
  DAILY_LIMIT_BDT,
  ExpenseCategory,
  ExpenseEntry,
  ExpenseScope,
  SheetConnection,
} from './types/expense';
import { formatTaka, getTodayDateStr } from './utils/dateUtils';

const LOCAL_STORAGE_KEY = 'takatrack_entries_v1';

function readLocalEntries(): ExpenseEntry[] {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((item) => ({
      ...item,
      scope:
        item.scope === 'bill' ||
        (BILL_CATEGORIES as readonly string[]).includes(item.category)
          ? 'bill'
          : 'daily',
    }));
  } catch {
    return [];
  }
}

export default function App() {
  const isOnline = useOnlineStatus();

  const [todayDate, setTodayDate] = useState<string>(getTodayDateStr);
  const [selectedDate, setSelectedDate] = useState<string>(getTodayDateStr);
  const prevTodayRef = useRef<string>(todayDate);

  const [activeTab, setActiveTab] = useState<AppTab>('today');

  // Auth & Google Sheets state
  const [user, setUser] = useState<User | null>(null);
  const [needsAuth, setNeedsAuth] = useState<boolean>(true);
  const [isAuthenticating, setIsAuthenticating] = useState<boolean>(false);
  const [connection, setConnection] = useState<SheetConnection | null>(null);
  const [isLoadingSheet, setIsLoadingSheet] = useState<boolean>(false);
  const [isCreatingSheet, setIsCreatingSheet] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // Expense entries (instant local persistence + live Google Sheet sync)
  const [entries, setEntries] = useState<ExpenseEntry[]>(readLocalEntries);

  // Modal & toast feedback
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [modalDefaultScope, setModalDefaultScope] = useState<ExpenseScope>('daily');
  const [editingEntry, setEditingEntry] = useState<ExpenseEntry | null>(null);
  const [toast, setToast] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(entries));
    } catch {
      // ignore quota errors
    }
  }, [entries]);

  // Auto-update calendar date on midnight rollover, tab focus, or visibility change
  useEffect(() => {
    const checkDateChange = () => {
      const current = getTodayDateStr();
      if (current !== prevTodayRef.current) {
        setSelectedDate((prevSelected) =>
          prevSelected === prevTodayRef.current ? current : prevSelected
        );
        prevTodayRef.current = current;
        setTodayDate(current);
      }
    };

    const interval = setInterval(checkDateChange, 30000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') checkDateChange();
    };
    window.addEventListener('focus', checkDateChange);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', checkDateChange);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const showToast = useCallback(
    (type: 'success' | 'error', message: string) => {
      setToast({ type, message });
    },
    []
  );

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  const handleAuthError = useCallback(
    (err: unknown) => {
      if (err instanceof AuthExpiredError) {
        clearAccessToken();
        setNeedsAuth(true);
        showToast('error', err.message);
        return true;
      }
      return false;
    },
    [showToast]
  );

  const syncAndMergeWithSheet = useCallback(
    async (
      token: string,
      activeConn: SheetConnection,
      localSnapshot: ExpenseEntry[]
    ) => {
      const remoteEntries = await fetchAllExpenses(token, activeConn);
      const remoteIds = new Set(remoteEntries.map((r) => r.id));

      const unsyncedLocal = localSnapshot.filter((l) => !remoteIds.has(l.id));
      if (unsyncedLocal.length > 0) {
        const runningDailySpent = new Map<string, number>();
        remoteEntries
          .filter((r) => r.scope !== 'bill')
          .forEach((r) => {
            runningDailySpent.set(
              r.date,
              (runningDailySpent.get(r.date) || 0) + r.amount
            );
          });

        for (const item of [...unsyncedLocal].reverse()) {
          if (item.scope === 'bill') {
            await appendExpenseRow(token, activeConn, item, 0);
          } else {
            const nextSpent =
              (runningDailySpent.get(item.date) || 0) + item.amount;
            runningDailySpent.set(item.date, nextSpent);
            const savedAfter = Math.max(0, DAILY_LIMIT_BDT - nextSpent);
            await appendExpenseRow(token, activeConn, item, savedAfter);
          }
        }

        const refreshed = await fetchAllExpenses(token, activeConn);
        setEntries(refreshed);
      } else {
        setEntries(remoteEntries);
      }
    },
    []
  );

  const loadFromGoogleDrive = useCallback(
    async (token: string) => {
      setIsLoadingSheet(true);
      try {
        const found = await findExistingTrackerSheet(token);
        if (found) {
          setConnection(found);
          await syncAndMergeWithSheet(token, found, readLocalEntries());
        } else {
          setConnection(null);
        }
      } catch (err) {
        if (!handleAuthError(err)) {
          showToast(
            'error',
            err instanceof Error
              ? err.message
              : 'Failed to load expenses from Google Sheets.'
          );
        }
      } finally {
        setIsLoadingSheet(false);
      }
    },
    [handleAuthError, showToast, syncAndMergeWithSheet]
  );

  useEffect(() => {
    const unsubscribe = initAuth(
      (authedUser, token) => {
        setUser(authedUser);
        setNeedsAuth(false);
        loadFromGoogleDrive(token);
      },
      () => {
        setNeedsAuth(true);
      }
    );
    return () => unsubscribe();
  }, [loadFromGoogleDrive]);

  const handleSignIn = async () => {
    setIsAuthenticating(true);
    try {
      const result = await googleSignIn();
      if (result) {
        setUser(result.user);
        setNeedsAuth(false);
        await loadFromGoogleDrive(result.accessToken);
        showToast('success', 'Connected to your Google account.');
      }
    } catch (err) {
      showToast(
        'error',
        err instanceof Error
          ? err.message
          : 'Google sign-in could not be completed.'
      );
    } finally {
      setIsAuthenticating(false);
    }
  };

  const handleSignOut = async () => {
    await logout();
    setUser(null);
    setNeedsAuth(true);
    setConnection(null);
    showToast('success', 'Signed out of Google account.');
  };

  const handleCreateSheet = async () => {
    const token = getAccessToken();
    if (!token) {
      setNeedsAuth(true);
      showToast('error', 'Please sign in with Google first.');
      return;
    }

    setIsCreatingSheet(true);
    try {
      const created = await createTrackerSpreadsheet(token);
      setConnection(created);
      await syncAndMergeWithSheet(token, created, entries);
      showToast('success', 'Created "TakaTrack 100 - Expenses" and synced your data.');
    } catch (err) {
      if (!handleAuthError(err)) {
        showToast(
          'error',
          err instanceof Error
            ? err.message
            : 'Could not create Google Sheet.'
        );
      }
    } finally {
      setIsCreatingSheet(false);
    }
  };

  const handleSyncNow = async () => {
    const token = getAccessToken();
    if (!token || !connection) {
      setNeedsAuth(true);
      return;
    }

    setIsLoadingSheet(true);
    try {
      await syncAndMergeWithSheet(token, connection, entries);
      setConnection((prev) =>
        prev ? { ...prev, lastSyncedAt: new Date().toISOString() } : prev
      );
      showToast('success', 'Synced with Google Sheets.');
    } catch (err) {
      if (!handleAuthError(err)) {
        showToast(
          'error',
          err instanceof Error ? err.message : 'Sync failed.'
        );
      }
    } finally {
      setIsLoadingSheet(false);
    }
  };

  // Strictly filter 'daily' expenses for the ৳100 daily limit card and daily list
  const dailyDayEntries = useMemo(
    () =>
      entries.filter(
        (e) => e.scope !== 'bill' && e.date === selectedDate
      ),
    [entries, selectedDate]
  );

  const spentSelectedDate = useMemo(
    () => dailyDayEntries.reduce((sum, e) => sum + e.amount, 0),
    [dailyDayEntries]
  );

  const handleOpenAdd = (scope: ExpenseScope = 'daily') => {
    setEditingEntry(null);
    setModalDefaultScope(scope);
    setIsModalOpen(true);
  };

  const handleSaveNew = async (data: {
    scope: ExpenseScope;
    amount: number;
    category: ExpenseCategory;
    note: string;
    date: string;
    time: string;
  }) => {
    const newEntry: ExpenseEntry = {
      id: `exp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      scope: data.scope,
      date: data.date,
      time: data.time,
      category: data.category,
      note: data.note,
      amount: data.amount,
    };

    const existingDailySpentForDate = entries
      .filter((e) => e.scope !== 'bill' && e.date === data.date)
      .reduce((sum, e) => sum + e.amount, 0);
    const savedAfter =
      data.scope === 'bill'
        ? 0
        : Math.max(
            0,
            DAILY_LIMIT_BDT - (existingDailySpentForDate + data.amount)
          );

    const token = getAccessToken();
    const canSyncSheet = Boolean(isOnline && token && !needsAuth && connection);

    if (!canSyncSheet) {
      setEntries((prev) => [newEntry, ...prev]);
      if (data.scope === 'daily') setSelectedDate(data.date);
      setIsModalOpen(false);
      showToast('success', `Logged ${formatTaka(data.amount)}.`);
      return;
    }

    setIsSubmitting(true);
    try {
      await appendExpenseRow(token!, connection!, newEntry, savedAfter);
      setEntries((prev) => [newEntry, ...prev]);
      if (data.scope === 'daily') setSelectedDate(data.date);
      setConnection((prev) =>
        prev ? { ...prev, lastSyncedAt: new Date().toISOString() } : prev
      );
      setIsModalOpen(false);
      showToast(
        'success',
        `Saved ${formatTaka(data.amount)} and synced to Google Sheets.`
      );
    } catch (err) {
      if (!handleAuthError(err)) {
        setEntries((prev) => [newEntry, ...prev]);
        if (data.scope === 'daily') setSelectedDate(data.date);
        setIsModalOpen(false);
        showToast(
          'error',
          `Saved locally, but Sheet sync failed: ${
            err instanceof Error ? err.message : 'Unknown error'
          }`
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateExisting = async (updated: ExpenseEntry) => {
    const token = getAccessToken();
    const canSyncSheet = Boolean(isOnline && token && !needsAuth && connection);

    if (!canSyncSheet) {
      setEntries((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
      if (updated.scope === 'daily') setSelectedDate(updated.date);
      setIsModalOpen(false);
      setEditingEntry(null);
      showToast('success', 'Expense updated.');
      return;
    }

    setIsSubmitting(true);
    try {
      const otherDailySpentForDate = entries
        .filter(
          (e) =>
            e.scope !== 'bill' &&
            e.date === updated.date &&
            e.id !== updated.id
        )
        .reduce((sum, e) => sum + e.amount, 0);
      const savedAfter =
        updated.scope === 'bill'
          ? 0
          : Math.max(
              0,
              DAILY_LIMIT_BDT - (otherDailySpentForDate + updated.amount)
            );

      await updateExpenseRow(token!, connection!, updated, savedAfter);
      setEntries((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
      if (updated.scope === 'daily') setSelectedDate(updated.date);
      setConnection((prev) =>
        prev ? { ...prev, lastSyncedAt: new Date().toISOString() } : prev
      );
      setIsModalOpen(false);
      setEditingEntry(null);
      showToast('success', 'Expense updated in Google Sheets.');
    } catch (err) {
      if (!handleAuthError(err)) {
        showToast(
          'error',
          err instanceof Error ? err.message : 'Failed to update expense.'
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteExisting = async (entry: ExpenseEntry) => {
    const token = getAccessToken();
    const canSyncSheet = Boolean(isOnline && token && !needsAuth && connection);

    if (!canSyncSheet) {
      setEntries((prev) => prev.filter((item) => item.id !== entry.id));
      setIsModalOpen(false);
      setEditingEntry(null);
      showToast('success', 'Expense removed.');
      return;
    }

    setIsSubmitting(true);
    try {
      await deleteExpenseRow(token!, connection!, entry.id);
      setEntries((prev) => prev.filter((item) => item.id !== entry.id));
      setConnection((prev) =>
        prev ? { ...prev, lastSyncedAt: new Date().toISOString() } : prev
      );
      setIsModalOpen(false);
      setEditingEntry(null);
      showToast('success', 'Expense removed from Google Sheets.');
    } catch (err) {
      if (!handleAuthError(err)) {
        showToast(
          'error',
          err instanceof Error ? err.message : 'Failed to delete expense.'
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <BackgroundCanvas />
      <OfflineIndicator />

      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-violet-200/50 bg-[#FCFBFD]/80 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-8 px-4 sm:px-6">
          <button
            type="button"
            onClick={() => setActiveTab('today')}
            className="font-display text-lg font-extrabold tracking-tight text-[#1E1B2E] whitespace-nowrap shrink-0"
          >
            TakaTrack 100
          </button>

          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-7 text-sm font-medium text-[#645D76]"
          >
            <button
              type="button"
              onClick={() => setActiveTab('today')}
              className={`whitespace-nowrap shrink-0 py-1 transition-colors ${
                activeTab === 'today'
                  ? 'font-semibold text-[#6D28D9] underline decoration-rose-400 decoration-2 underline-offset-8'
                  : 'hover:text-[#1E1B2E]'
              }`}
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('insights')}
              className={`whitespace-nowrap shrink-0 py-1 transition-colors ${
                activeTab === 'insights'
                  ? 'font-semibold text-[#6D28D9] underline decoration-rose-400 decoration-2 underline-offset-8'
                  : 'hover:text-[#1E1B2E]'
              }`}
            >
              Insights
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('sheets')}
              className={`whitespace-nowrap shrink-0 py-1 transition-colors ${
                activeTab === 'sheets'
                  ? 'font-semibold text-[#6D28D9] underline decoration-rose-400 decoration-2 underline-offset-8'
                  : 'hover:text-[#1E1B2E]'
              }`}
            >
              Google Sheets
            </button>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="lg:hidden">
              <PWAInstallButton variant="compact" />
            </div>

            {connection && !needsAuth ? (
              <button
                type="button"
                onClick={handleSyncNow}
                disabled={isLoadingSheet}
                aria-label="Refresh from Google Sheets"
                className="lg:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-violet-200 bg-white/80 text-[#5B21B6] hover:bg-violet-50 transition"
              >
                <RefreshCw
                  className={`h-4 w-4 ${isLoadingSheet ? 'animate-spin' : ''}`}
                />
              </button>
            ) : null}

            <button
              type="button"
              onClick={() => handleOpenAdd('daily')}
              className="hidden lg:inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-rose-500 px-4 py-2 text-xs font-semibold text-white shadow-sm shadow-violet-500/20 hover:opacity-95 active:scale-[0.98] transition whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span>Add Expense</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-5 pb-24 sm:px-6 lg:pb-12">
        {activeTab === 'today' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left Column on Desktop / Top on Mobile: Daily ৳100 Highlight Card */}
            <div className="lg:col-span-5 space-y-4">
              <DailyHighlightCard
                selectedDate={selectedDate}
                todayDate={todayDate}
                spentTotal={spentSelectedDate}
                entryCount={dailyDayEntries.length}
              />

              {connection && !needsAuth && (
                <div className="hidden lg:flex glass-surface-subtle items-center justify-between gap-3 rounded-2xl px-4 py-3 text-xs text-[#645D76]">
                  <div className="flex items-center gap-2 min-w-0">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span className="truncate font-medium text-[#1E1B2E]">
                      {connection.spreadsheetTitle}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleSyncNow}
                    disabled={isLoadingSheet}
                    className="font-semibold text-violet-700 hover:text-violet-900 whitespace-nowrap shrink-0"
                  >
                    {isLoadingSheet ? 'Syncing...' : 'Sync Now'}
                  </button>
                </div>
              )}
            </div>

            {/* Right Column on Desktop / Below on Mobile: Date Scroller, Daily Expenses, and Rent/Bills Summary */}
            <div className="lg:col-span-7 space-y-5">
              <DateScroller
                selectedDate={selectedDate}
                todayDate={todayDate}
                onSelectDate={setSelectedDate}
              />

              <ExpenseList
                selectedDate={selectedDate}
                entries={dailyDayEntries}
                isLoading={isLoadingSheet}
                onSelectEntry={(entry) => {
                  setEditingEntry(entry);
                  setModalDefaultScope(entry.scope || 'daily');
                  setIsModalOpen(true);
                }}
                onAddNew={() => handleOpenAdd('daily')}
              />

              {/* Rent, Electricity & Major Bills + Grand Total Summary */}
              <BillsSummarySection
                entries={entries}
                todayDate={todayDate}
                onAddBill={() => handleOpenAdd('bill')}
                onSelectEntry={(entry) => {
                  setEditingEntry(entry);
                  setModalDefaultScope('bill');
                  setIsModalOpen(true);
                }}
              />
            </div>
          </div>
        )}

        {activeTab === 'insights' && (
          <InsightsView entries={entries} todayDate={todayDate} />
        )}

        {activeTab === 'sheets' && (
          <SheetsSyncView
            user={user}
            needsAuth={needsAuth}
            isAuthenticating={isAuthenticating}
            connection={connection}
            entries={entries}
            isSyncing={isLoadingSheet}
            isCreatingSheet={isCreatingSheet}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
            onCreateSheet={handleCreateSheet}
            onSyncNow={handleSyncNow}
          />
        )}
      </main>

      {/* Mobile Fixed Bottom Thumb-Zone Navigation + Quick Add CTA */}
      <nav
        aria-label="Mobile bottom navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-violet-200/60 bg-[#FCFBFD]/90 backdrop-blur-xl pb-safe"
      >
        <div className="grid grid-cols-4 items-center h-16 px-2 gap-1">
          <button
            type="button"
            onClick={() => setActiveTab('today')}
            className={`min-h-[48px] flex flex-col items-center justify-center rounded-xl transition ${
              activeTab === 'today'
                ? 'text-[#6D28D9] font-semibold'
                : 'text-[#645D76]'
            }`}
          >
            <Home className="h-5 w-5" />
            <span className="mt-1 text-[10px] tracking-tight">Today</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('insights')}
            className={`min-h-[48px] flex flex-col items-center justify-center rounded-xl transition ${
              activeTab === 'insights'
                ? 'text-[#6D28D9] font-semibold'
                : 'text-[#645D76]'
            }`}
          >
            <BarChart3 className="h-5 w-5" />
            <span className="mt-1 text-[10px] tracking-tight">Insights</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('sheets')}
            className={`min-h-[48px] flex flex-col items-center justify-center rounded-xl transition ${
              activeTab === 'sheets'
                ? 'text-[#6D28D9] font-semibold'
                : 'text-[#645D76]'
            }`}
          >
            <FileSpreadsheet className="h-5 w-5" />
            <span className="mt-1 text-[10px] tracking-tight">Sheets</span>
          </button>

          <button
            type="button"
            onClick={() => handleOpenAdd('daily')}
            className="min-h-[46px] flex items-center justify-center gap-1 rounded-2xl bg-gradient-to-r from-violet-600 to-rose-500 px-3 text-xs font-semibold text-white shadow-md shadow-violet-500/20 active:scale-[0.97] transition whitespace-nowrap"
          >
            <Plus className="h-4 w-4 shrink-0" />
            <span>Add</span>
          </button>
        </div>
      </nav>

      {/* Add / Edit Expense Modal */}
      <ExpenseModal
        isOpen={isModalOpen}
        defaultDate={selectedDate}
        defaultScope={modalDefaultScope}
        editingEntry={editingEntry}
        isSubmitting={isSubmitting}
        isSheetConnected={Boolean(connection && !needsAuth)}
        onClose={() => {
          if (!isSubmitting) {
            setIsModalOpen(false);
            setEditingEntry(null);
          }
        }}
        onSaveNew={handleSaveNew}
        onUpdateExisting={handleUpdateExisting}
        onDeleteExisting={handleDeleteExisting}
      />

      {/* Non-intrusive Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-20 lg:bottom-6 left-1/2 z-50 -translate-x-1/2 flex items-center gap-2.5 rounded-2xl px-4 py-2.5 text-xs font-semibold shadow-lg backdrop-blur-md max-w-[92vw] ${
            toast.type === 'error'
              ? 'border border-rose-200 bg-rose-50/95 text-rose-800'
              : 'border border-violet-200 bg-white/95 text-[#1E1B2E]'
          }`}
        >
          <span className="truncate">{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            className="shrink-0 text-[#645D76] hover:text-[#1E1B2E]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
