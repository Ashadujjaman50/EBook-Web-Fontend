'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Archive,
  ArchiveRestore,
  BookOpen,
  LayoutGrid,
  List,
  Lock,
  Plus,
  Search,
  Unlock,
} from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { BookCoverCard } from '@/components/books/BookCoverCard';
import { CreateBookModal } from '@/components/books/CreateBookModal';
import { PinUnlockModal } from '@/components/books/PinUnlockModal';
import { AppShell } from '@/components/layout/AppShell';
import { pullSyncData, pushBook, resolveMediaUrl, updateUserPreferences } from '@/lib/api/client';
import { BOOK_GENRES, BOOK_STATUSES, parseCoverColors } from '@/lib/bookMeta';
import { useAkhorStore } from '@/store/useAkhorStore';
import type { Book, SyncPullResponse } from '@/types/akhor';

export default function LibraryPage() {
  const queryClient = useQueryClient();
  const user = useAkhorStore((s) => s.user);
  const preferences = useAkhorStore((s) => s.preferences);
  const setSession = useAkhorStore((s) => s.setSession);
  const unlockedPrivate = useAkhorStore((s) => s.unlockedPrivate);
  const setUnlockedPrivate = useAkhorStore((s) => s.setUnlockedPrivate);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [showLockedOnly, setShowLockedOnly] = useState(false);
  const [showPinModal, setShowPinModal] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [restoringBookId, setRestoringBookId] = useState<string | null>(null);
  const isListView = preferences?.libraryViewMode === 'LIST';

  async function handleToggleViewMode() {
    const nextMode = isListView ? 'GRID' : 'LIST';
    if (user) {
      setSession(user, { ...(preferences || {}), libraryViewMode: nextMode });
    }
    try {
      const res = await updateUserPreferences({ libraryViewMode: nextMode });
      setSession(user, res.preferences);
    } catch {
      // optimistic state remains
    }
  }

  const { data, isLoading } = useQuery({
    queryKey: ['sync-pull'],
    queryFn: () => pullSyncData(0),
    enabled: Boolean(user),
  });

  const lockActive = Boolean(user?.lockModeEnabled) && !unlockedPrivate;
  const allNonDeleted = (data?.books || []).filter((b) => !b.isDeleted);
  const allChapters = (data?.chapters || []).filter((c) => !c.isDeleted);
  const lockedCount = allNonDeleted.filter((b) => b.isLocked).length;
  const archivedCount = allNonDeleted.filter(
    (b) => (lockActive ? !b.isLocked : true) && b.status === 'ARCHIVED',
  ).length;

  async function handleRestoreBook(book: Book) {
    setRestoringBookId(book.id);
    const updated: Book = {
      ...book,
      status: 'IN_PROGRESS',
      version: book.version + 1,
      updatedAt: Date.now(),
    };
    queryClient.setQueryData<SyncPullResponse | undefined>(['sync-pull'], (prev) =>
      prev ? { ...prev, books: prev.books.map((b) => (b.id === book.id ? updated : b)) } : prev,
    );
    try {
      await pushBook(updated);
      await queryClient.invalidateQueries({ queryKey: ['sync-pull'] });
    } finally {
      setRestoringBookId(null);
    }
  }

  const books = allNonDeleted
    .filter((b) => {
      if (showLockedOnly) return b.isLocked && !lockActive;
      return lockActive ? !b.isLocked : true;
    })
    .filter((b) => {
      if (showLockedOnly) return true;
      if (statusFilter === 'ALL') return b.status !== 'ARCHIVED';
      if (statusFilter === 'IN_PROGRESS') {
        return b.status === 'IN_PROGRESS' || b.status === 'ONGOING';
      }
      return b.status === statusFilter;
    })
    .filter((b) => {
      const q = search.trim().toLowerCase();
      if (!q) return true;
      return (
        b.title.toLowerCase().includes(q) ||
        b.subtitle.toLowerCase().includes(q) ||
        b.authorName.toLowerCase().includes(q)
      );
    });

  return (
    <AppShell title="আমার লাইব্রেরি">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-[240px] max-w-md flex-1 items-center gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="বই খুঁজুন..."
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] py-2.5 pl-10 pr-4 text-sm outline-none focus:border-[var(--primary)]"
            />
          </div>
          <button
            type="button"
            onClick={() => void handleToggleViewMode()}
            title={isListView ? 'Switch to Grid View' : 'Switch to List View'}
            className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text-main)] transition hover:border-[var(--primary)] hover:bg-[var(--soft-surface)] hover:text-[var(--primary)]"
          >
            {isListView ? <LayoutGrid className="h-4 w-4" /> : <List className="h-4 w-4" />}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              ['ALL', 'ALL'],
              ['IN_PROGRESS', 'IN PROGRESS'],
              ['COMPLETED', 'COMPLETED'],
              ['DRAFT', 'DRAFT'],
            ] as const
          ).map(([st, label]) => (
            <button
              key={st}
              type="button"
              onClick={() => {
                setShowLockedOnly(false);
                setStatusFilter(st);
              }}
              className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                !showLockedOnly && statusFilter === st
                  ? 'border-[var(--primary)] bg-[var(--soft-surface)] text-[var(--primary)]'
                  : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)]'
              }`}
            >
              {label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              setShowLockedOnly(false);
              setStatusFilter('ARCHIVED');
            }}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold ${
              !showLockedOnly && statusFilter === 'ARCHIVED'
                ? 'border-[var(--primary)] bg-[var(--soft-surface)] text-[var(--primary)]'
                : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)]'
            }`}
          >
            <Archive className="h-3.5 w-3.5" />
            <span>Archived ({archivedCount})</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (lockActive) {
                setShowPinModal(true);
              } else {
                setShowLockedOnly((v) => !v);
              }
            }}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold ${
              showLockedOnly
                ? 'border-[var(--primary)] bg-[var(--soft-surface)] text-[var(--primary)]'
                : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)]'
            }`}
          >
            {lockActive ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
            <span>Private ({lockedCount})</span>
          </button>
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-[var(--surface)] hover:bg-[var(--primary-hover)]"
          >
            <Plus className="h-4 w-4" />
            নতুন বই
          </button>
        </div>
      </div>

      {showLockedOnly && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--accent-warm)]/40 bg-[var(--accent-warm)]/10 px-4 py-3 text-xs font-semibold text-[var(--text-main)]">
          <div className="flex items-center gap-2.5">
            <Lock className="h-4 w-4 shrink-0 text-[var(--accent-warm)]" />
            <span>
              Private Shelf মোড চালু আছে — এখানে শুধু PIN-সুরক্ষিত (লক করা) বইগুলো দেখাচ্ছে।
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setUnlockedPrivate(false);
              setShowLockedOnly(false);
              setStatusFilter('ALL');
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--primary)] px-3.5 py-1.5 text-xs font-semibold text-[var(--surface)] transition hover:bg-[var(--primary-hover)]"
          >
            <Lock className="h-3.5 w-3.5" />
            <span>লক করুন</span>
          </button>
        </div>
      )}

      {!showLockedOnly && statusFilter === 'ARCHIVED' && (
        <div className="mb-4 flex items-center gap-2.5 rounded-xl border border-[var(--primary)]/30 bg-[var(--soft-surface)]/50 px-4 py-3 text-xs font-semibold text-[var(--text-main)]">
          <Archive className="h-4 w-4 shrink-0 text-[var(--primary)]" />
          <span>
            আর্কাইভ শেল্ফ — অ্যাক্টিভ লাইব্রেরি থেকে সরানো বইগুলো এখানে সংরক্ষিত আছে। যেকোনো সময়{' '}
            <strong>Restore</strong> করে আবার লাইব্রেরিতে ফিরিয়ে আনতে পারবেন।
          </span>
        </div>
      )}

      {isLoading ? (
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center text-sm text-[var(--text-muted)]">
          লোড হচ্ছে...
        </div>
      ) : books.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-10 text-center shadow-[var(--shadow)]">
          {!showLockedOnly && statusFilter === 'ARCHIVED' ? (
            <Archive className="mx-auto h-9 w-9 text-[var(--text-muted)] opacity-70" />
          ) : (
            <Lock className="mx-auto h-9 w-9 text-[var(--text-muted)] opacity-70" />
          )}
          <h3 className="serif-font mt-3 text-lg font-bold">
            {showLockedOnly
              ? 'Private Shelf-এ কোনো বই নেই'
              : statusFilter === 'ARCHIVED'
                ? 'কোনো আর্কাইভ করা বই নেই'
                : 'কোনো বই পাওয়া যায়নি'}
          </h3>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            {showLockedOnly
              ? 'আপনার কোনো বই এখনো লক করা হয়নি। মোবাইল অ্যাপ বা ওয়েব থেকে বই লক করলে সেগুলো এখানে দেখাবে।'
              : statusFilter === 'ARCHIVED'
                ? 'বইয়ের ডিটেইলস মেনু থেকে কোনো বই Archive করলে সেটি অ্যাক্টিভ লাইব্রেরি থেকে সরে এখানে চলে আসবে।'
                : 'নতুন বই তৈরি করুন অথবা ফিল্টার পরিবর্তন করে দেখুন।'}
          </p>
        </div>
      ) : (
        <div
          className={
            preferences?.libraryViewMode === 'LIST'
              ? 'flex flex-col gap-3'
              : 'grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3'
          }
        >
          {books.map((book) => {
            const { bgHex, titleHex } = parseCoverColors(book.coverColorHex);
            const coverSrc = resolveMediaUrl(book.coverImageUri);
            const chapterCount = allChapters.filter((c) => c.bookId === book.id).length;
            const statusLabel =
              BOOK_STATUSES.find((s) => s.key === book.status)?.label ||
              (book.status === 'ONGOING' ? 'In Progress' : book.status.replace(/_/g, ' '));
            const genreLabel =
              BOOK_GENRES.find((g) => g.key === book.genre)?.label ||
              book.genre.replace(/_/g, ' ');
            const subLine =
              book.subtitle?.trim() ||
              book.description?.trim() ||
              `লেখক: ${book.authorName || 'Me'}`;

            return isListView ? (
              <div
                key={book.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow)]"
              >
                <div className="flex min-w-0 flex-1 items-center gap-4">
                  <BookCoverCard
                    title={book.title}
                    subtitle={book.subtitle}
                    authorName={book.authorName}
                    coverTemplate={book.coverTemplate}
                    coverColorHex={book.coverColorHex}
                    coverImageUri={book.coverImageUri}
                    hideText
                    className="h-24 w-[72px] shrink-0 rounded-lg p-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="serif-font truncate text-base font-bold">{book.title}</h3>
                      <span className="rounded-full bg-[var(--soft-surface)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--primary)]">
                        {statusLabel}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs font-semibold text-[var(--primary)]">
                      {genreLabel} • {chapterCount} চ্যাপ্টার
                    </p>
                    <p className="mt-1 line-clamp-1 text-xs text-[var(--text-muted)]">{subLine}</p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <Link
                    href={`/books/${book.id}`}
                    className="rounded-xl bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-[var(--surface)]"
                  >
                    চ্যাপ্টার ও এডিট
                  </Link>
                  {book.status === 'ARCHIVED' ? (
                    <button
                      type="button"
                      disabled={restoringBookId === book.id}
                      onClick={() => void handleRestoreBook(book)}
                      className="flex items-center justify-center gap-1 rounded-xl border border-[var(--primary)]/40 bg-[var(--soft-surface)]/60 px-3 py-2 text-xs font-semibold text-[var(--primary)] hover:bg-[var(--soft-surface)] disabled:opacity-60"
                    >
                      <ArchiveRestore className="h-3.5 w-3.5" />
                      {restoringBookId === book.id ? 'Restoring...' : 'Restore'}
                    </button>
                  ) : (
                    <Link
                      href={`/reader/${book.id}`}
                      className="flex items-center justify-center gap-1 rounded-xl border border-[var(--border)] px-3 py-2 text-xs font-semibold hover:bg-[var(--soft-surface)]"
                    >
                      <BookOpen className="h-3.5 w-3.5" />
                      পড়ুন
                    </Link>
                  )}
                </div>
              </div>
            ) : (
              <div
                key={book.id}
                className="flex flex-col justify-between rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow)]"
              >
                <div>
                  <div
                    className="relative mb-4 flex h-32 items-end overflow-hidden rounded-xl p-4 shadow-sm"
                    style={{
                      background: `linear-gradient(145deg, ${bgHex}EE 0%, ${bgHex} 65%, #111813 145%)`,
                    }}
                  >
                    {coverSrc && (
                      <img
                        src={coverSrc}
                        alt={book.title}
                        className="absolute inset-0 h-full w-full object-cover opacity-85"
                      />
                    )}
                    {/* Cover Style Pattern Overlay */}
                    <div className="pointer-events-none absolute inset-y-0 left-0 w-3 bg-gradient-to-r from-black/30 to-transparent" />
                    {book.coverTemplate === 'EDITORIAL_FRAME' && (
                      <div
                        className="pointer-events-none absolute inset-2 rounded-lg border"
                        style={{ borderColor: `${titleHex}55` }}
                      />
                    )}
                    {book.coverTemplate === 'DUOTONE_ARCH' && (
                      <div
                        className="pointer-events-none absolute inset-x-6 bottom-0 top-3 rounded-t-full border bg-black/15"
                        style={{ borderColor: `${titleHex}44` }}
                      />
                    )}
                    {book.coverTemplate === 'BOTANICAL_PRINT' && (
                      <div
                        className="pointer-events-none absolute right-3 top-3 h-10 w-10 rounded-full border border-dashed opacity-50"
                        style={{ borderColor: titleHex }}
                      />
                    )}

                    <div className="relative z-10 rounded-lg bg-black/35 px-2.5 py-1 backdrop-blur-[2px]">
                      <h3
                        className="serif-font line-clamp-2 text-lg font-bold"
                        style={{ color: titleHex }}
                      >
                        {book.title}
                      </h3>
                    </div>
                  </div>

                  {/* Left: Genre & Subtitle/Author | Right: Status & Chapters */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-[var(--primary)]">
                        {genreLabel}
                      </p>
                      <p className="mt-1 line-clamp-1 text-xs text-[var(--text-muted)]">
                        {subLine}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <span className="inline-block rounded-full bg-[var(--soft-surface)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--primary)]">
                        {statusLabel}
                      </span>
                      <p className="mt-1 text-[11px] font-medium text-[var(--text-muted)]">
                        {chapterCount} চ্যাপ্টার
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex gap-2">
                  <Link
                    href={`/books/${book.id}`}
                    className="flex flex-1 items-center justify-center rounded-xl bg-[var(--primary)] px-3 py-2 text-xs font-semibold text-[var(--surface)]"
                  >
                    চ্যাপ্টার ও এডিট
                  </Link>
                  {book.status === 'ARCHIVED' ? (
                    <button
                      type="button"
                      disabled={restoringBookId === book.id}
                      onClick={() => void handleRestoreBook(book)}
                      className="flex items-center justify-center gap-1 rounded-xl border border-[var(--primary)]/40 bg-[var(--soft-surface)]/60 px-3 py-2 text-xs font-semibold text-[var(--primary)] hover:bg-[var(--soft-surface)] disabled:opacity-60"
                    >
                      <ArchiveRestore className="h-3.5 w-3.5" />
                      {restoringBookId === book.id ? 'Restoring...' : 'Restore'}
                    </button>
                  ) : (
                    <Link
                      href={`/reader/${book.id}`}
                      className="flex items-center justify-center gap-1 rounded-xl border border-[var(--border)] px-3 py-2 text-xs font-semibold hover:bg-[var(--soft-surface)]"
                    >
                      <BookOpen className="h-3.5 w-3.5" />
                      পড়ুন
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showCreate && <CreateBookModal onClose={() => setShowCreate(false)} />}

      {showPinModal && (
        <PinUnlockModal
          storedPinHash={user?.lockPinHash}
          onUnlocked={() => {
            setUnlockedPrivate(true);
            setShowLockedOnly(true);
            setShowPinModal(false);
          }}
          onClose={() => setShowPinModal(false)}
        />
      )}
    </AppShell>
  );
}
