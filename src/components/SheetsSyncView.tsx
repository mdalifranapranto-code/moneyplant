import React from 'react';
import { User } from 'firebase/auth';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  FileSpreadsheet,
  LogOut,
  RefreshCw,
  Smartphone,
} from 'lucide-react';
import { ExpenseEntry, SheetConnection } from '../types/expense';
import { exportExpensesToCSV } from '../utils/dateUtils';
import { GoogleSignInButton } from './GoogleSignInButton';
import { PWAInstallButton } from './PWAInstallButton';

interface SheetsSyncViewProps {
  user: User | null;
  needsAuth: boolean;
  isAuthenticating: boolean;
  connection: SheetConnection | null;
  entries: ExpenseEntry[];
  isSyncing: boolean;
  isCreatingSheet: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onCreateSheet: () => void;
  onSyncNow: () => void;
}

export const SheetsSyncView: React.FC<SheetsSyncViewProps> = ({
  user,
  needsAuth,
  isAuthenticating,
  connection,
  entries,
  isSyncing,
  isCreatingSheet,
  onSignIn,
  onSignOut,
  onCreateSheet,
  onSyncNow,
}) => {
  return (
    <div className="space-y-4">
      {/* Google Account & Sheet Connection Card */}
      <section className="glass-card rounded-3xl p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-100 to-rose-100 text-violet-700">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-[#1E1B2E]">
                Google Sheets Live Sync
              </h2>
              <p className="text-xs text-[#645D76]">
                Connect once to auto-sync your expenses to Google Drive
              </p>
            </div>
          </div>
        </div>

        {needsAuth || !user ? (
          <div className="mt-5 rounded-2xl border border-violet-200/70 bg-white/70 p-4">
            <p className="text-sm text-[#4A4458]">
              Sign in with Google to create or link your{' '}
              <strong>TakaTrack 100 - Expenses</strong> spreadsheet. Any
              expenses already logged on this device ({entries.length}) will sync
              automatically once connected.
            </p>
            <div className="mt-4">
              <GoogleSignInButton
                onClick={onSignIn}
                loading={isAuthenticating}
                className="w-full sm:w-auto"
              />
            </div>
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            {/* Signed-in User Summary */}
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-violet-100 bg-white/65 px-4 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-[#1E1B2E]">
                  {user.displayName || 'Google Account'}
                </p>
                <p className="truncate text-xs text-[#645D76]">{user.email}</p>
              </div>
              <button
                type="button"
                onClick={onSignOut}
                className="min-h-[40px] shrink-0 flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50/70 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 transition"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign out</span>
              </button>
            </div>

            {/* Connected Spreadsheet Status */}
            {connection ? (
              <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/50 p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      <span>Connected Spreadsheet</span>
                    </div>
                    <p className="mt-1 font-display text-sm font-bold text-[#1E1B2E]">
                      {connection.spreadsheetTitle}
                    </p>
                    <p className="mt-0.5 text-xs text-[#645D76]">
                      Tab: {connection.sheetTabName}
                      {connection.lastSyncedAt ? (
                        <>
                          <span aria-hidden="true"> · </span>
                          <span>
                            Synced{' '}
                            {new Date(connection.lastSyncedAt).toLocaleTimeString(
                              [],
                              { hour: '2-digit', minute: '2-digit' }
                            )}
                          </span>
                        </>
                      ) : null}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={onSyncNow}
                    disabled={isSyncing}
                    className="min-h-[44px] flex-1 sm:flex-none inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-rose-500 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:opacity-95 disabled:opacity-60 transition"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`}
                    />
                    <span>{isSyncing ? 'Syncing...' : 'Sync Now'}</span>
                  </button>

                  <a
                    href={connection.spreadsheetUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[44px] flex-1 sm:flex-none inline-flex items-center justify-center gap-2 rounded-xl border border-violet-200 bg-white px-4 py-2 text-xs font-semibold text-[#1E1B2E] hover:bg-violet-50 transition"
                  >
                    <span>Open Sheet</span>
                    <ExternalLink className="h-3.5 w-3.5 text-violet-600" />
                  </a>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-violet-200/80 bg-white/75 p-4">
                <p className="text-sm font-medium text-[#1E1B2E]">
                  No tracker sheet found yet in your Google Drive.
                </p>
                <p className="mt-1 text-xs text-[#645D76]">
                  Create a dedicated formatted spreadsheet once and every
                  expense will sync automatically.
                </p>
                <button
                  type="button"
                  onClick={onCreateSheet}
                  disabled={isCreatingSheet}
                  className="mt-4 w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-rose-500 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:opacity-95 disabled:opacity-60 transition"
                >
                  <FileSpreadsheet className="h-4 w-4" />
                  <span>
                    {isCreatingSheet
                      ? 'Creating Google Sheet...'
                      : 'Create & Connect Google Sheet'}
                  </span>
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Excel / CSV Report Download Card */}
      <section className="glass-card rounded-3xl p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-[#1E1B2E]">
              Excel & Offline Report
            </h2>
            <p className="text-xs text-[#645D76]">
              Download all {entries.length} logged expenses as an Excel-compatible
              CSV file
            </p>
          </div>
          <button
            type="button"
            onClick={() => exportExpensesToCSV(entries)}
            disabled={entries.length === 0}
            className="min-h-[44px] shrink-0 inline-flex items-center gap-2 rounded-xl border border-violet-200 bg-white px-4 py-2 text-xs font-semibold text-[#1E1B2E] hover:bg-violet-50 disabled:opacity-50 transition whitespace-nowrap"
          >
            <Download className="h-4 w-4 text-violet-600" />
            <span>Download Excel</span>
          </button>
        </div>
      </section>

      {/* Mobile App Install Card */}
      <section className="glass-card rounded-3xl p-5 sm:p-6">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-100 to-violet-100 text-rose-600">
            <Smartphone className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-base font-bold text-[#1E1B2E]">
              Install on Mobile Home Screen
            </h2>
            <p className="text-xs text-[#645D76]">
              Launch TakaTrack 100 full-screen like a native app
            </p>
          </div>
        </div>

        <div className="mt-4">
          <PWAInstallButton variant="card" />
          <p className="mt-2.5 text-xs text-[#645D76]">
            On Android Chrome, tap the Install button above (or browser menu → Add
            to Home screen). On iPhone Safari, tap Share → Add to Home Screen.
          </p>
        </div>
      </section>
    </div>
  );
};
