import {
  BILL_CATEGORIES,
  DAILY_LIMIT_BDT,
  EXPENSE_CATEGORIES,
  ExpenseCategory,
  ExpenseEntry,
  ExpenseScope,
  SheetConnection,
} from '../types/expense';

export const SPREADSHEET_TITLE = 'TakaTrack 100 - Expenses';
const DEFAULT_TAB_NAME = 'Expenses';

export class AuthExpiredError extends Error {
  constructor(message = 'Your Google session expired. Please sign in again to sync.') {
    super(message);
    this.name = 'AuthExpiredError';
  }
}

async function googleFetch(url: string, token: string, init: RequestInit = {}) {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });

  if (res.status === 401) {
    throw new AuthExpiredError();
  }

  if (!res.ok) {
    let details = `Request failed (${res.status})`;
    try {
      const errJson = await res.json();
      if (errJson?.error?.message) {
        details = errJson.error.message;
      }
    } catch {
      // ignore json parse error
    }
    throw new Error(details);
  }

  return res.json();
}

function escapeSheetName(tabName: string): string {
  const escaped = tabName.replace(/'/g, "''");
  return `'${escaped}'`;
}

export async function findExistingTrackerSheet(
  token: string
): Promise<SheetConnection | null> {
  const q = `name = '${SPREADSHEET_TITLE}' and mimeType = 'application/vnd.google-apps.spreadsheet' and trashed = false`;
  const url = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
    q
  )}&fields=files(id,name,webViewLink)&orderBy=modifiedTime desc&pageSize=5`;

  const data = await googleFetch(url, token);
  const files: Array<{ id: string; name: string; webViewLink?: string }> = data.files || [];
  if (files.length === 0) {
    return null;
  }

  return getSpreadsheetMetadata(token, files[0].id);
}

export async function getSpreadsheetMetadata(
  token: string,
  spreadsheetId: string
): Promise<SheetConnection> {
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?fields=spreadsheetId,spreadsheetUrl,properties.title,sheets.properties(sheetId,title)`;
  const meta = await googleFetch(url, token);
  const firstSheet = meta.sheets?.[0]?.properties;

  if (!firstSheet?.title) {
    throw new Error('Could not find a worksheet tab inside the spreadsheet.');
  }

  return {
    spreadsheetId: meta.spreadsheetId,
    spreadsheetTitle: meta.properties?.title || SPREADSHEET_TITLE,
    spreadsheetUrl:
      meta.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${meta.spreadsheetId}`,
    sheetTabName: firstSheet.title,
    sheetId: firstSheet.sheetId ?? 0,
    lastSyncedAt: new Date().toISOString(),
  };
}

export async function createTrackerSpreadsheet(
  token: string
): Promise<SheetConnection> {
  const createPayload = {
    properties: {
      title: SPREADSHEET_TITLE,
    },
    sheets: [
      {
        properties: {
          title: DEFAULT_TAB_NAME,
          gridProperties: {
            frozenRowCount: 1,
          },
        },
      },
    ],
  };

  const created = await googleFetch(
    'https://sheets.googleapis.com/v4/spreadsheets',
    token,
    {
      method: 'POST',
      body: JSON.stringify(createPayload),
    }
  );

  const spreadsheetId: string = created.spreadsheetId;
  const sheetId: number = created.sheets?.[0]?.properties?.sheetId ?? 0;
  const tabName: string = created.sheets?.[0]?.properties?.title || DEFAULT_TAB_NAME;

  const headers = [
    [
      'ID',
      'Date',
      'Time',
      'Category',
      'Note / Paid To',
      'Amount (BDT)',
      'Daily Limit (BDT)',
      'Saved Today (BDT)',
      'Type',
    ],
  ];

  const headerRange = `${escapeSheetName(tabName)}!A1:I1`;
  await googleFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(
      headerRange
    )}?valueInputOption=USER_ENTERED`,
    token,
    {
      method: 'PUT',
      body: JSON.stringify({ values: headers }),
    }
  );

  await googleFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({
        requests: [
          {
            repeatCell: {
              range: {
                sheetId,
                startRowIndex: 0,
                endRowIndex: 1,
                startColumnIndex: 0,
                endColumnIndex: 9,
              },
              cell: {
                userEnteredFormat: {
                  backgroundColor: { red: 0.93, green: 0.91, blue: 0.99 },
                  textFormat: {
                    foregroundColor: { red: 0.12, green: 0.11, blue: 0.18 },
                    bold: true,
                    fontSize: 10,
                  },
                },
              },
              fields: 'userEnteredFormat(backgroundColor,textFormat)',
            },
          },
        ],
      }),
    }
  );

  return {
    spreadsheetId,
    spreadsheetTitle: created.properties?.title || SPREADSHEET_TITLE,
    spreadsheetUrl:
      created.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${spreadsheetId}`,
    sheetTabName: tabName,
    sheetId,
    lastSyncedAt: new Date().toISOString(),
  };
}

function normalizeCategory(raw: string): ExpenseCategory {
  const clean = (raw || '').trim().toLowerCase();
  const dailyMatch = EXPENSE_CATEGORIES.find((c) => c.toLowerCase() === clean);
  if (dailyMatch) return dailyMatch;
  const billMatch = BILL_CATEGORIES.find((c) => c.toLowerCase() === clean);
  if (billMatch) return billMatch;
  return 'Other';
}

function inferScope(rawType: string, category: ExpenseCategory): ExpenseScope {
  if ((rawType || '').trim().toLowerCase() === 'bill') return 'bill';
  if ((rawType || '').trim().toLowerCase() === 'daily') return 'daily';
  if ((BILL_CATEGORIES as readonly string[]).includes(category)) return 'bill';
  return 'daily';
}

export async function fetchAllExpenses(
  token: string,
  connection: SheetConnection
): Promise<ExpenseEntry[]> {
  const range = `${escapeSheetName(connection.sheetTabName)}!A2:I`;
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${connection.spreadsheetId}/values/${encodeURIComponent(
    range
  )}`;
  const data = await googleFetch(url, token);
  const rows: string[][] = data.values || [];

  const entries: ExpenseEntry[] = [];
  rows.forEach((row, idx) => {
    const id = (row[0] || '').trim();
    const date = (row[1] || '').trim();
    const time = (row[2] || '12:00').trim();
    const category = normalizeCategory(row[3] || '');
    const note = (row[4] || '').trim();
    const amount = Number(row[5]);
    const scope = inferScope(row[8] || '', category);

    if (!id || !date || !Number.isFinite(amount) || amount <= 0) {
      return;
    }

    entries.push({
      id,
      scope,
      date,
      time,
      category,
      note,
      amount,
      rowIndex: idx + 2,
    });
  });

  return entries.sort((a, b) => {
    const dateCmp = b.date.localeCompare(a.date);
    if (dateCmp !== 0) return dateCmp;
    return b.time.localeCompare(a.time);
  });
}

function toSheetRow(entry: ExpenseEntry, savedAfterEntry: number): (string | number)[] {
  const isBill = entry.scope === 'bill';
  return [
    entry.id,
    entry.date,
    entry.time,
    entry.category,
    entry.note,
    entry.amount,
    isBill ? 'N/A' : DAILY_LIMIT_BDT,
    isBill ? 'N/A' : savedAfterEntry,
    isBill ? 'Bill' : 'Daily',
  ];
}

export async function appendExpenseRow(
  token: string,
  connection: SheetConnection,
  entry: ExpenseEntry,
  savedAfterEntry: number
): Promise<void> {
  const range = `${escapeSheetName(connection.sheetTabName)}!A:I`;
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${connection.spreadsheetId}/values/${encodeURIComponent(
    range
  )}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`;

  await googleFetch(url, token, {
    method: 'POST',
    body: JSON.stringify({
      values: [toSheetRow(entry, savedAfterEntry)],
    }),
  });
}

async function findRowNumberById(
  token: string,
  connection: SheetConnection,
  entryId: string
): Promise<number> {
  const range = `${escapeSheetName(connection.sheetTabName)}!A2:A`;
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${connection.spreadsheetId}/values/${encodeURIComponent(
    range
  )}`;
  const data = await googleFetch(url, token);
  const rows: string[][] = data.values || [];

  const idx = rows.findIndex((r) => (r[0] || '').trim() === entryId);
  if (idx === -1) {
    throw new Error('Could not find this expense row in your Google Sheet.');
  }
  return idx + 2;
}

export async function updateExpenseRow(
  token: string,
  connection: SheetConnection,
  entry: ExpenseEntry,
  savedAfterEntry: number
): Promise<void> {
  const rowNumber = await findRowNumberById(token, connection, entry.id);
  const range = `${escapeSheetName(connection.sheetTabName)}!A${rowNumber}:I${rowNumber}`;
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${connection.spreadsheetId}/values/${encodeURIComponent(
    range
  )}?valueInputOption=USER_ENTERED`;

  await googleFetch(url, token, {
    method: 'PUT',
    body: JSON.stringify({
      values: [toSheetRow(entry, savedAfterEntry)],
    }),
  });
}

export async function deleteExpenseRow(
  token: string,
  connection: SheetConnection,
  entryId: string
): Promise<void> {
  const rowNumber = await findRowNumberById(token, connection, entryId);
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${connection.spreadsheetId}:batchUpdate`;

  await googleFetch(url, token, {
    method: 'POST',
    body: JSON.stringify({
      requests: [
        {
          deleteDimension: {
            range: {
              sheetId: connection.sheetId,
              dimension: 'ROWS',
              startIndex: rowNumber - 1,
              endIndex: rowNumber,
            },
          },
        },
      ],
    }),
  });
}
