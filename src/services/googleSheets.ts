import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { SheetSyncTarget } from '../types/ward';

export const SCOPES = ['https://www.googleapis.com/auth/spreadsheets'];

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
SCOPES.forEach((scope) => provider.addScope(scope));
provider.setCustomParameters({ prompt: 'select_account' });

// In-memory access token cache ONLY (never localStorage/sessionStorage)
let isSigningIn = false;
let cachedAccessToken: string | null = null;

export const initAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) => {
  return onAuthStateChanged(auth, async (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        onAuthSuccess?.(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        onAuthFailure?.();
      }
    } else {
      cachedAccessToken = null;
      onAuthFailure?.();
    }
  });
};

export const googleSignIn = async (): Promise<{
  user: User;
  accessToken: string;
}> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('ไม่ได้รับสิทธิ์การเข้าถึง Google Sheets กรุณาลองใหม่อีกครั้ง');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } catch (err: unknown) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code)
        : '';
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      throw new Error(
        'หน้าต่างเข้าสู่ระบบถูกปิดก่อนสำเร็จ (หากขึ้น Error 403: access_denied กรุณาเลือกบัญชีผู้พัฒนา หรือเพิ่มอีเมลใน Test users ของ Google Cloud Console)'
      );
    }
    if (code === 'auth/popup-blocked') {
      throw new Error('เบราว์เซอร์บล็อกหน้าต่าง Pop-up กรุณาอนุญาต Pop-up แล้วลองใหม่อีกครั้ง');
    }
    if (code === 'auth/unauthorized-domain') {
      throw new Error('โดเมนนี้ยังไม่ได้รับอนุญาตใน Firebase Authentication');
    }
    throw err;
  } finally {
    isSigningIn = false;
  }
};

export const getAccessToken = (): string | null => cachedAccessToken;

export const logoutGoogle = async (): Promise<void> => {
  await auth.signOut();
  cachedAccessToken = null;
};

export const extractSpreadsheetId = (input: string): string => {
  const trimmed = input.trim();
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (match && match[1]) {
    return match[1];
  }
  return trimmed;
};

const REQUIRED_TABS = [
  'ความพึงพอใจ',
  'ตัวชี้วัด',
  'บันทึกกิจกรรมการพยาบาล',
  'เอกสารและการประชุม',
  'ตารางเวรปฏิบัติงาน',
  'ทำเนียบบุคลากร',
];

async function sheetsFetch(url: string, accessToken: string, options?: RequestInit) {
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(options?.headers || {}),
    },
  });
  const data = await res.json();
  if (!res.ok) {
    const message = data?.error?.message || `Google Sheets API Error (${res.status})`;
    throw new Error(message);
  }
  return data;
}

export async function createWardSpreadsheet(
  accessToken: string,
  title = 'หอผู้ป่วยกุมารเวชกรรม รพร.เวียงสระ - ฐานข้อมูล'
): Promise<SheetSyncTarget> {
  const body = {
    properties: { title },
    sheets: REQUIRED_TABS.map((tabTitle) => ({
      properties: { title: tabTitle },
    })),
  };

  const created = await sheetsFetch(
    'https://sheets.googleapis.com/v4/spreadsheets',
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify(body),
    }
  );

  return {
    spreadsheetId: created.spreadsheetId,
    spreadsheetTitle: created.properties?.title || title,
    spreadsheetUrl:
      created.spreadsheetUrl ||
      `https://docs.google.com/spreadsheets/d/${created.spreadsheetId}/edit`,
  };
}

export async function getSpreadsheetMetadata(
  accessToken: string,
  spreadsheetId: string
): Promise<{ title: string; url: string; sheetNames: string[] }> {
  const data = await sheetsFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}?fields=properties.title,spreadsheetUrl,sheets.properties.title`,
    accessToken
  );

  const sheetNames: string[] = (data.sheets || [])
    .map((s: { properties?: { title?: string } }) => s.properties?.title)
    .filter(Boolean);

  return {
    title: data.properties?.title || spreadsheetId,
    url:
      data.spreadsheetUrl ||
      `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`,
    sheetNames,
  };
}

export async function ensureTabExists(
  accessToken: string,
  spreadsheetId: string,
  tabName: string
): Promise<void> {
  const meta = await getSpreadsheetMetadata(accessToken, spreadsheetId);
  if (meta.sheetNames.includes(tabName)) {
    return;
  }
  await sheetsFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        requests: [
          {
            addSheet: {
              properties: { title: tabName },
            },
          },
        ],
      }),
    }
  );
}

export async function appendRowsToSheet(
  accessToken: string,
  spreadsheetId: string,
  tabName: string,
  headers: string[],
  rows: (string | number)[][]
): Promise<void> {
  await ensureTabExists(accessToken, spreadsheetId, tabName);

  // Check if header row already exists
  const existing = await sheetsFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}/values/${encodeURIComponent(`${tabName}!A1:A1`)}`,
    accessToken
  );

  const valuesToAppend =
    !existing.values || existing.values.length === 0 ? [headers, ...rows] : rows;

  await sheetsFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}/values/${encodeURIComponent(
      `${tabName}!A1`
    )}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({ values: valuesToAppend }),
    }
  );
}

export async function replaceTabValues(
  accessToken: string,
  spreadsheetId: string,
  tabName: string,
  values: (string | number)[][]
): Promise<void> {
  await ensureTabExists(accessToken, spreadsheetId, tabName);

  await sheetsFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}/values/${encodeURIComponent(`${tabName}!A:Z`)}:clear`,
    accessToken,
    { method: 'POST', body: JSON.stringify({}) }
  );

  await sheetsFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}/values/${encodeURIComponent(`${tabName}!A1`)}?valueInputOption=USER_ENTERED`,
    accessToken,
    {
      method: 'PUT',
      body: JSON.stringify({ values }),
    }
  );
}

export async function readTabValues(
  accessToken: string,
  spreadsheetId: string,
  tabName: string
): Promise<string[][]> {
  const data = await sheetsFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}/values/${encodeURIComponent(`${tabName}!A1:AZ300`)}`,
    accessToken
  );
  return data.values || [];
}
