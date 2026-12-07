import { create } from 'zustand';
import { writeCachedSession } from '@/lib/localCache';
import type { AkhorUser, UserPreferences } from '@/types/akhor';

export type WebThemeMode = 'SYSTEM' | 'LIGHT' | 'DARK';
export type WebPaperTheme = 'LIGHT' | 'SEPIA' | 'DARK';

export const WEB_THEME_KEY = 'akhor_web_theme_mode';
export const WEB_PAPER_KEY = 'akhor_web_reading_theme';

function resolveIsDark(mode: WebThemeMode): boolean {
  if (mode === 'DARK') return true;
  if (mode === 'LIGHT') return false;
  if (typeof window !== 'undefined') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  }
  return false;
}

function applyDomTheme(mode: WebThemeMode) {
  if (typeof document === 'undefined') return;
  if (resolveIsDark(mode)) {
    document.documentElement.setAttribute('data-theme', 'dark');
  } else {
    document.documentElement.removeAttribute('data-theme');
  }
}

interface AkhorStore {
  user: AkhorUser | null;
  preferences: UserPreferences | null;
  authReady: boolean;
  themeMode: WebThemeMode;
  theme: 'light' | 'dark';
  webPaperTheme: WebPaperTheme;
  unlockedPrivate: boolean;
  setSession: (user: AkhorUser | null, preferences?: UserPreferences | null) => void;
  setAuthReady: (ready: boolean) => void;
  setWebThemeMode: (mode: WebThemeMode) => void;
  toggleTheme: () => void;
  setWebPaperTheme: (paper: WebPaperTheme) => void;
  setUnlockedPrivate: (unlocked: boolean) => void;
}

export const useAkhorStore = create<AkhorStore>((set) => ({
  user: null,
  preferences: null,
  authReady: false,
  themeMode: 'LIGHT',
  theme: 'light',
  webPaperTheme: 'LIGHT',
  unlockedPrivate: false,
  setSession: (user, preferences = null) => {
    writeCachedSession(user, preferences);
    set({ user, preferences });
  },
  setAuthReady: (authReady) => set({ authReady }),
  setWebThemeMode: (mode) =>
    set(() => {
      if (typeof window !== 'undefined') {
        localStorage.setItem(WEB_THEME_KEY, mode);
      }
      applyDomTheme(mode);
      return { themeMode: mode, theme: resolveIsDark(mode) ? 'dark' : 'light' };
    }),
  toggleTheme: () =>
    set((state) => {
      const nextMode: WebThemeMode = state.theme === 'dark' ? 'LIGHT' : 'DARK';
      if (typeof window !== 'undefined') {
        localStorage.setItem(WEB_THEME_KEY, nextMode);
      }
      applyDomTheme(nextMode);
      return { themeMode: nextMode, theme: nextMode === 'DARK' ? 'dark' : 'light' };
    }),
  setWebPaperTheme: (paper) =>
    set(() => {
      if (typeof window !== 'undefined') {
        localStorage.setItem(WEB_PAPER_KEY, paper);
      }
      return { webPaperTheme: paper };
    }),
  setUnlockedPrivate: (unlockedPrivate) => set({ unlockedPrivate }),
}));
