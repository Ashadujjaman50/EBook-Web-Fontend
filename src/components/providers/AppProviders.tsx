'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { onAuthStateChanged } from 'firebase/auth';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  createOrRefreshSession,
  DEVICE_REVOKED_EVENT,
  pullSyncData,
  WEB_SESSION_TOKEN_KEY,
} from '@/lib/api/client';
import { getFirebaseAuth, signOutFirebase } from '@/lib/firebase';
import {
  clearAllLocalCache,
  readCachedSession,
  readCachedSyncData,
  writeCachedSession,
  writeCachedSyncData,
} from '@/lib/localCache';
import {
  useAkhorStore,
  WEB_PAPER_KEY,
  WEB_THEME_KEY,
  type WebPaperTheme,
  type WebThemeMode,
} from '@/store/useAkhorStore';
import type { SyncPullResponse } from '@/types/akhor';

const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 5 * 60_000,
            gcTime: 60 * 60_000,
            retry: 1,
            refetchOnWindowFocus: false,
            refetchOnMount: false,
            refetchOnReconnect: true,
          },
        },
      }),
  );

  const user = useAkhorStore((s) => s.user);
  const setSession = useAkhorStore((s) => s.setSession);
  const setAuthReady = useAkhorStore((s) => s.setAuthReady);
  const setWebThemeMode = useAkhorStore((s) => s.setWebThemeMode);
  const setWebPaperTheme = useAkhorStore((s) => s.setWebPaperTheme);
  const hydratedRef = useRef(false);
  const lastSyncedUidRef = useRef<string | null>(null);

  // 1. Instant synchronous hydration from localStorage before first paint (zero reload flash!)
  useIsomorphicLayoutEffect(() => {
    if (hydratedRef.current) return;
    hydratedRef.current = true;

    const savedTheme = (localStorage.getItem(WEB_THEME_KEY) as WebThemeMode | null) || 'LIGHT';
    setWebThemeMode(savedTheme);
    const savedPaper = (localStorage.getItem(WEB_PAPER_KEY) as WebPaperTheme | null) || 'LIGHT';
    setWebPaperTheme(savedPaper);

    const cachedSession = readCachedSession();
    if (cachedSession?.user) {
      setSession(cachedSession.user, cachedSession.preferences);
      const cachedSync = readCachedSyncData(cachedSession.user.uid);
      if (cachedSync) {
        queryClient.setQueryData(['sync-pull'], cachedSync);
      }
    }
  }, [queryClient, setSession, setWebPaperTheme, setWebThemeMode]);

  // 2. Automatically persist every ['sync-pull'] cache update to localStorage
  useEffect(() => {
    const unsubscribe = queryClient.getQueryCache().subscribe((event) => {
      if (event.type !== 'updated') return;
      if (event.query.queryKey[0] !== 'sync-pull') return;
      const data = event.query.state.data as SyncPullResponse | undefined;
      const currentUid = useAkhorStore.getState().user?.uid;
      if (data && currentUid) {
        writeCachedSyncData(currentUid, data);
      }
    });
    return () => unsubscribe();
  }, [queryClient]);

  // 3. Handle remote device revocation cleanly (sign out Firebase + clear stale session)
  useEffect(() => {
    const onRevoked = () => {
      clearAllLocalCache();
      queryClient.clear();
      setSession(null, null);
      setAuthReady(true);
      void signOutFirebase().catch(() => {});
    };
    window.addEventListener(DEVICE_REVOKED_EVENT, onRevoked);
    return () => window.removeEventListener(DEVICE_REVOKED_EVENT, onRevoked);
  }, [queryClient, setAuthReady, setSession]);

  // 4. Verify & refresh auth session silently in the background
  useEffect(() => {
    const auth = getFirebaseAuth();
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        const webToken = localStorage.getItem(WEB_SESSION_TOKEN_KEY);
        if (webToken) {
          try {
            const session = await createOrRefreshSession(webToken);
            setSession(session.user, session.preferences);
            writeCachedSession(session.user, session.preferences);
            setAuthReady(true);
            return;
          } catch {
            localStorage.removeItem(WEB_SESSION_TOKEN_KEY);
          }
        }
        clearAllLocalCache();
        queryClient.removeQueries({ queryKey: ['sync-pull'] });
        setSession(null, null);
        setAuthReady(true);
        return;
      }

      try {
        const token = await fbUser.getIdToken();
        const session = await createOrRefreshSession(token);
        setSession(session.user, session.preferences);
        writeCachedSession(session.user, session.preferences);
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (msg.includes('DEVICE_REVOKED')) {
          clearAllLocalCache();
          queryClient.clear();
          setSession(null, null);
          await signOutFirebase().catch(() => {});
          return;
        }
        const cached = readCachedSession();
        if (cached?.user?.uid === fbUser.uid) {
          setSession(cached.user, cached.preferences);
        } else {
          const fallbackUser = {
            uid: fbUser.uid,
            email: fbUser.email,
            displayName: fbUser.displayName,
            photoUrl: fbUser.photoURL,
            authorDisplayName: fbUser.displayName || 'Author',
            lockModeEnabled: false,
          };
          setSession(fallbackUser, null);
          writeCachedSession(fallbackUser, null);
        }
      } finally {
        setAuthReady(true);
      }
    });

    return () => unsub();
  }, [queryClient, setAuthReady, setSession]);

  // 4. Immediately warm full workspace data once per authenticated user (login or first boot)
  useEffect(() => {
    if (!user?.uid) {
      lastSyncedUidRef.current = null;
      return;
    }

    // Seed from localStorage immediately if switching/logging in
    if (!queryClient.getQueryData(['sync-pull'])) {
      const cachedSync = readCachedSyncData(user.uid);
      if (cachedSync) {
        queryClient.setQueryData(['sync-pull'], cachedSync);
      }
    }

    if (lastSyncedUidRef.current === user.uid) return;
    lastSyncedUidRef.current = user.uid;

    // Silent background sync to pull latest cloud changes without clearing existing UI
    void queryClient.prefetchQuery({
      queryKey: ['sync-pull'],
      queryFn: () => pullSyncData(0),
      staleTime: 0,
    });
  }, [queryClient, user?.uid]);

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
