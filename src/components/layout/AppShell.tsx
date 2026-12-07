'use client';

import { useIsFetching, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  BookOpen,
  FileEdit,
  Home,
  LogOut,
  Menu,
  Moon,
  RefreshCw,
  Settings,
  StickyNote,
  Sun,
  WifiOff,
  X,
} from 'lucide-react';
import { WEB_SESSION_TOKEN_KEY } from '@/lib/api/client';
import { signOutFirebase } from '@/lib/firebase';
import { clearAllLocalCache } from '@/lib/localCache';
import { useAkhorStore } from '@/store/useAkhorStore';

const NAV_ITEMS = [
  { href: '/', label: 'ড্যাশবোর্ড', icon: Home },
  { href: '/library', label: 'আমার লাইব্রেরি', icon: BookOpen },
  { href: '/studio', label: 'লেখা স্টুডিও (Docs)', icon: FileEdit },
  { href: '/notes', label: 'Scene Notes', icon: StickyNote },
  { href: '/settings', label: 'সেটিংস', icon: Settings },
];

export function AppShell({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const isFetchingSync = useIsFetching({ queryKey: ['sync-pull'] }) > 0;

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isOnline, setIsOnline] = useState(true);

  const user = useAkhorStore((s) => s.user);
  const authReady = useAkhorStore((s) => s.authReady);
  const theme = useAkhorStore((s) => s.theme);
  const toggleTheme = useAkhorStore((s) => s.toggleTheme);

  useEffect(() => {
    setIsOnline(navigator.onLine);
    const onUp = () => {
      setIsOnline(true);
      void queryClient.invalidateQueries({ queryKey: ['sync-pull'] });
    };
    const onDown = () => setIsOnline(false);
    window.addEventListener('online', onUp);
    window.addEventListener('offline', onDown);
    return () => {
      window.removeEventListener('online', onUp);
      window.removeEventListener('offline', onDown);
    };
  }, [queryClient]);

  // Silent background sync every 60s when tab is visible & online (never blocks clicks)
  useEffect(() => {
    if (!user) return;
    const timer = setInterval(() => {
      if (navigator.onLine && document.visibilityState === 'visible') {
        void queryClient.refetchQueries({ queryKey: ['sync-pull'], type: 'active' });
      }
    }, 60_000);
    return () => clearInterval(timer);
  }, [queryClient, user]);

  // Prefetch core navigation routes on idle so clicking sidebar tabs is instant
  useEffect(() => {
    if (!user) return;
    const routes = ['/', '/library', '/studio', '/notes', '/settings'];
    const id = window.setTimeout(() => {
      for (const r of routes) {
        router.prefetch(r);
      }
    }, 250);
    return () => window.clearTimeout(id);
  }, [router, user]);

  useEffect(() => {
    if (authReady && !user && pathname !== '/login') {
      router.replace('/login');
    }
  }, [authReady, pathname, router, user]);

  const initials = (user?.displayName || user?.authorDisplayName || 'অ').slice(0, 1);

  return (
    <div className="flex min-h-screen w-full bg-[var(--bg)] text-[var(--text-main)]">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[272px] flex-col border-r border-[var(--border)] bg-[var(--surface)] transition-transform duration-200 md:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-[68px] shrink-0 items-center justify-between border-b border-[var(--border)] px-5">
          <div className="flex items-center gap-3">
            <img
              src="/assets/brand/akhor-logo.png"
              alt="AKHOR Logo"
              className="h-10 w-10 rounded-[10px] object-cover shadow-sm"
            />
            <div>
              <h1 className="serif-font text-lg font-bold leading-tight">অক্ষর ওয়েব</h1>
              <p className="text-xs text-[var(--text-muted)]">নিজের লেখা, নিজের পৃথিবী</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1 text-[var(--text-muted)] md:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex flex-1 flex-col gap-1.5 overflow-y-auto px-3 py-5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === '/'
                ? pathname === '/'
                : item.href === '/library'
                  ? pathname === '/library' || pathname.startsWith('/books/')
                  : pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-[var(--soft-surface)] text-[var(--primary)]'
                    : 'text-[var(--text-muted)] hover:bg-[var(--soft-surface)]/60 hover:text-[var(--primary)]'
                }`}
              >
                <Icon className="h-[18px] w-[18px]" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {user && (
          <div className="border-t border-[var(--border)] p-4">
            <button
              type="button"
              onClick={async () => {
                localStorage.removeItem(WEB_SESSION_TOKEN_KEY);
                clearAllLocalCache();
                queryClient.clear();
                await signOutFirebase();
                router.replace('/login');
              }}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-[var(--border)] px-3 py-2 text-sm font-medium text-[var(--text-muted)] transition hover:bg-[var(--soft-surface)] hover:text-[var(--text-main)]"
            >
              <LogOut className="h-4 w-4" />
              <span>সাইন আউট</span>
            </button>
          </div>
        )}
      </aside>

      {/* Main workspace */}
      <div className="flex min-w-0 flex-1 flex-col md:ml-[272px]">
        <header className="sticky top-0 z-30 flex h-[68px] items-center justify-between border-b border-[var(--border)] bg-[var(--surface)] px-4 md:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-1.5 text-[var(--text-main)] hover:bg-[var(--soft-surface)] md:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h2 className="serif-font text-lg font-semibold">{title}</h2>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Auto-Sync Icon Button */}
            <button
              type="button"
              onClick={() => void queryClient.invalidateQueries({ queryKey: ['sync-pull'] })}
              title={isFetchingSync ? 'Syncing with Cloud...' : 'Auto-Sync active (Click to sync now)'}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)] text-[var(--primary)] transition hover:bg-[var(--soft-surface)]"
            >
              <RefreshCw className={`h-4 w-4 ${isFetchingSync ? 'animate-spin' : ''}`} />
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              title="থিম পরিবর্তন করুন"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)] text-[var(--text-main)] transition hover:bg-[var(--soft-surface)]"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <div className="flex items-center gap-2.5 rounded-full border border-[var(--border)] bg-[var(--elevated)] px-3 py-1.5">
              {user?.photoUrl ? (
                <img
                  src={user.photoUrl}
                  alt={user.displayName || 'User'}
                  className="h-7 w-7 rounded-full object-cover"
                />
              ) : (
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--secondary)] text-xs font-bold text-[var(--surface)]">
                  {initials}
                </div>
              )}
              <span className="hidden text-sm font-medium sm:inline">
                {user?.displayName || user?.authorDisplayName || 'অনলাইন ইউজার'}
              </span>
            </div>
          </div>
        </header>

        {!isOnline && (
          <div className="flex items-center justify-center gap-2 bg-[var(--error)] px-4 py-2 text-xs font-medium text-white">
            <WifiOff className="h-4 w-4" />
            <span>ইন্টারনেট সংযোগ বিচ্ছিন্ন। সংযোগ ফিরলে লাইভ সিঙ্ক পুনরায় চালু হবে।</span>
          </div>
        )}

        <main className="mx-auto w-full max-w-[1200px] flex-1 p-4 md:p-8">{children}</main>
      </div>
    </div>
  );
}
