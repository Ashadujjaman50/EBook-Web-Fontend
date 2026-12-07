import { resolveDefaultPlateUrl } from '@/lib/defaultPlates';
import { getFirebaseAuth } from '@/lib/firebase';
import type {
  Book,
  Chapter,
  ImageAsset,
  SessionResponse,
  SyncPullResponse,
  UserPreferences,
  WritingEntry,
} from '@/types/akhor';

export const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  'https://fs1mdevn97ytaxa1kcqm7zdd.sin.prisma.build'
).replace(/\/+$/, '');

export const WEB_SESSION_TOKEN_KEY = 'akhor_web_session_token';
export const WEB_DEVICE_ID_KEY = 'akhor_web_device_id';

export interface DeviceSession {
  deviceId: string;
  deviceName: string;
  platform: 'WEB' | 'ANDROID' | string;
  lastActiveAt: number;
  createdAt: number;
  isCurrent: boolean;
}

function getWebDeviceHeaders(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  let deviceId = localStorage.getItem(WEB_DEVICE_ID_KEY);
  if (!deviceId) {
    deviceId = `web_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    localStorage.setItem(WEB_DEVICE_ID_KEY, deviceId);
  }
  const ua = navigator.userAgent;
  const browser = ua.includes('Edg/')
    ? 'Edge'
    : ua.includes('Chrome/')
      ? 'Chrome'
      : ua.includes('Firefox/')
        ? 'Firefox'
        : ua.includes('Safari/')
          ? 'Safari'
          : 'Web Browser';
  const os = ua.includes('Windows')
    ? 'Windows'
    : ua.includes('Mac')
      ? 'macOS'
      : ua.includes('Android')
        ? 'Android Web'
        : 'Linux';
  return {
    'X-Device-Id': deviceId,
    'X-Device-Platform': 'WEB',
    'X-Device-Name': `${browser} (${os})`,
  };
}

async function getAuthHeader(): Promise<Record<string, string>> {
  try {
    const auth = getFirebaseAuth();
    const user = auth.currentUser;
    if (user) {
      const token = await user.getIdToken();
      return { Authorization: `Bearer ${token}` };
    }
  } catch {
    // fallback to QR web session token
  }
  if (typeof window !== 'undefined') {
    const webToken = localStorage.getItem(WEB_SESSION_TOKEN_KEY);
    if (webToken) {
      return { Authorization: `Bearer ${webToken}` };
    }
  }
  return {};
}

async function requestJson<T>(
  path: string,
  options: RequestInit = {},
  explicitToken?: string,
): Promise<T> {
  const authHeader: Record<string, string> = explicitToken
    ? { Authorization: `Bearer ${explicitToken}` }
    : await getAuthHeader();

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...getWebDeviceHeaders(),
      ...authHeader,
      ...(options.headers || {}),
    },
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    if (res.status === 401 && text.includes('DEVICE_REVOKED') && typeof window !== 'undefined') {
      localStorage.removeItem(WEB_SESSION_TOKEN_KEY);
    }
    throw new Error(text || `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export async function fetchDevices(): Promise<{ devices: DeviceSession[] }> {
  return requestJson<{ devices: DeviceSession[] }>('/api/auth/devices', { method: 'GET' });
}

export async function removeDevice(deviceId: string): Promise<{ ok: boolean }> {
  return requestJson<{ ok: boolean }>(`/api/auth/devices/${encodeURIComponent(deviceId)}`, {
    method: 'DELETE',
  });
}

export async function createBookShareLink(
  bookId: string,
  snapshot?: { book: Book; chapters: Chapter[] },
): Promise<{ shareToken: string }> {
  try {
    return await requestJson<{ shareToken: string }>(`/api/share/${encodeURIComponent(bookId)}`, {
      method: 'POST',
    });
  } catch (err) {
    if (snapshot) {
      const localRes = await fetch('/api/share', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookId,
          book: snapshot.book,
          chapters: snapshot.chapters,
        }),
      });
      if (localRes.ok) {
        return localRes.json() as Promise<{ shareToken: string }>;
      }
    }
    throw err;
  }
}

export async function fetchSharedBook(
  token: string,
): Promise<{ book: Book; chapters: Chapter[] }> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/share/${encodeURIComponent(token)}`);
    if (res.ok) return res.json();
  } catch {
    // fall through to local Next.js share store
  }
  const localRes = await fetch(`/api/share/${encodeURIComponent(token)}`);
  if (localRes.ok) return localRes.json();
  throw new Error('Shared book not found');
}

export async function createOrRefreshSession(
  explicitToken?: string,
  payload: {
    authorDisplayName?: string;
    lockModeEnabled?: boolean;
    lockPinHash?: string | null;
  } = {},
): Promise<SessionResponse> {
  return requestJson<SessionResponse>(
    '/api/auth/session',
    { method: 'POST', body: JSON.stringify(payload) },
    explicitToken,
  );
}

export async function updateUserPreferences(
  prefs: Partial<UserPreferences>,
): Promise<{ preferences: UserPreferences }> {
  return requestJson<{ preferences: UserPreferences }>('/api/preferences', {
    method: 'PUT',
    body: JSON.stringify({ ...prefs, updatedAt: Date.now() }),
  });
}

export async function createQrLoginSession(): Promise<{
  sessionId: string;
  qrToken: string;
  expiresAt: number;
}> {
  const res = await fetch(`${API_BASE_URL}/api/auth/qr/create`, { method: 'POST' });
  if (!res.ok) throw new Error('QR session create failed');
  return res.json();
}

export async function getQrLoginStatus(sessionId: string): Promise<{
  status: 'PENDING' | 'APPROVED' | 'EXPIRED';
  webToken?: string;
  user?: SessionResponse['user'];
  preferences?: SessionResponse['preferences'];
}> {
  const res = await fetch(`${API_BASE_URL}/api/auth/qr/status/${encodeURIComponent(sessionId)}`);
  if (!res.ok) throw new Error('QR status failed');
  return res.json();
}

export async function pullSyncData(since = 0): Promise<SyncPullResponse> {
  return requestJson<SyncPullResponse>(`/api/sync/pull?since=${since}`, {
    method: 'GET',
  });
}

export async function pushBook(book: Book): Promise<unknown> {
  return requestJson('/api/sync/push', {
    method: 'POST',
    body: JSON.stringify({
      books: [{ ...book, baseVersion: book.version, force: true }],
    }),
  });
}

export async function pushChapter(chapter: Chapter): Promise<unknown> {
  return requestJson('/api/sync/push', {
    method: 'POST',
    body: JSON.stringify({
      chapters: [{ ...chapter, baseVersion: chapter.version, force: true }],
    }),
  });
}

export async function pushWritingEntry(entry: WritingEntry): Promise<unknown> {
  return requestJson('/api/sync/push', {
    method: 'POST',
    body: JSON.stringify({
      writingEntries: [{ ...entry, baseVersion: entry.version, force: true }],
    }),
  });
}

export async function uploadMediaFile(
  file: File | Blob,
  meta: { bookId?: string; chapterId?: string; fileName?: string } = {},
): Promise<ImageAsset & { publicUrl?: string }> {
  const authHeader = await getAuthHeader();
  const form = new FormData();
  const fileName =
    meta.fileName || (file instanceof File ? file.name : `image_${Date.now()}.png`);
  form.append('file', file, fileName);
  form.append('fileName', fileName);
  if (meta.bookId) form.append('bookId', meta.bookId);
  if (meta.chapterId) form.append('chapterId', meta.chapterId);

  const res = await fetch(`${API_BASE_URL}/api/media/upload`, {
    method: 'POST',
    headers: authHeader,
    body: form,
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(text || `Upload failed (${res.status})`);
  }
  const data = await res.json();
  return data.asset || data;
}

export function resolveMediaUrl(uri?: string | null): string {
  if (!uri) return '';
  const plate = resolveDefaultPlateUrl(uri);
  if (plate) return plate;
  if (uri.startsWith('http://') || uri.startsWith('https://') || uri.startsWith('data:') || uri.startsWith('blob:') || uri.startsWith('/assets/')) {
    return uri;
  }
  if (uri.startsWith('/')) {
    return `${API_BASE_URL}${uri}`;
  }
  return uri;
}
