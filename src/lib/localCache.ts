import type { AkhorUser, SyncPullResponse, UserPreferences } from '@/types/akhor';

const SESSION_CACHE_KEY = 'akhor_web_cached_session_v1';
const SYNC_CACHE_KEY = 'akhor_web_cached_sync_v1';

export interface CachedSession {
  user: AkhorUser;
  preferences: UserPreferences | null;
  savedAt: number;
}

interface CachedSyncEnvelope {
  uid: string;
  data: SyncPullResponse;
  savedAt: number;
}

export function readCachedSession(): CachedSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(SESSION_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedSession;
    if (!parsed?.user?.uid) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function writeCachedSession(
  user: AkhorUser | null,
  preferences: UserPreferences | null,
) {
  if (typeof window === 'undefined') return;
  try {
    if (!user) {
      localStorage.removeItem(SESSION_CACHE_KEY);
      return;
    }
    const payload: CachedSession = { user, preferences, savedAt: Date.now() };
    localStorage.setItem(SESSION_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage quota errors
  }
}

export function readCachedSyncData(uid?: string | null): SyncPullResponse | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(SYNC_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedSyncEnvelope;
    if (!parsed?.data) return null;
    if (uid && parsed.uid && parsed.uid !== uid) return null;
    return parsed.data;
  } catch {
    return null;
  }
}

export function writeCachedSyncData(uid: string, data: SyncPullResponse) {
  if (typeof window === 'undefined' || !uid || !data) return;
  try {
    const payload: CachedSyncEnvelope = { uid, data, savedAt: Date.now() };
    localStorage.setItem(SYNC_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage quota errors (e.g. very large inline data)
  }
}

export function clearAllLocalCache() {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(SESSION_CACHE_KEY);
    localStorage.removeItem(SYNC_CACHE_KEY);
  } catch {
    // ignore
  }
}
