'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { onAuthStateChanged } from 'firebase/auth';
import { useEffect, useState } from 'react';
import { createOrRefreshSession, WEB_SESSION_TOKEN_KEY } from '@/lib/api/client';
import { getFirebaseAuth } from '@/lib/firebase';
import {
  useAkhorStore,
  WEB_PAPER_KEY,
  WEB_THEME_KEY,
  type WebPaperTheme,
  type WebThemeMode,
} from '@/store/useAkhorStore';

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 20_000,
            retry: 1,
            refetchOnWindowFocus: true,
          },
        },
      }),
  );

  const setSession = useAkhorStore((s) => s.setSession);
  const setAuthReady = useAkhorStore((s) => s.setAuthReady);
  const setWebThemeMode = useAkhorStore((s) => s.setWebThemeMode);
  const setWebPaperTheme = useAkhorStore((s) => s.setWebPaperTheme);

  useEffect(() => {
    const savedTheme = (localStorage.getItem(WEB_THEME_KEY) as WebThemeMode | null) || 'LIGHT';
    setWebThemeMode(savedTheme);
    const savedPaper = (localStorage.getItem(WEB_PAPER_KEY) as WebPaperTheme | null) || 'LIGHT';
    setWebPaperTheme(savedPaper);
  }, [setWebPaperTheme, setWebThemeMode]);

  useEffect(() => {
    const auth = getFirebaseAuth();
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        const webToken = localStorage.getItem(WEB_SESSION_TOKEN_KEY);
        if (webToken) {
          try {
            const session = await createOrRefreshSession(webToken);
            setSession(session.user, session.preferences);
            setAuthReady(true);
            return;
          } catch {
            localStorage.removeItem(WEB_SESSION_TOKEN_KEY);
          }
        }
        setSession(null, null);
        setAuthReady(true);
        return;
      }

      try {
        const token = await fbUser.getIdToken();
        const session = await createOrRefreshSession(token);
        setSession(session.user, session.preferences);
      } catch {
        setSession(
          {
            uid: fbUser.uid,
            email: fbUser.email,
            displayName: fbUser.displayName,
            photoUrl: fbUser.photoURL,
            authorDisplayName: fbUser.displayName || 'Author',
            lockModeEnabled: false,
          },
          null,
        );
      } finally {
        setAuthReady(true);
      }
    });

    return () => unsub();
  }, [setAuthReady, setSession]);

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
