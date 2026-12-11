'use client';

import { useQuery } from '@tanstack/react-query';
import { BookMarked, BookOpen, Clock, FileEdit, FileText, Lock, Plus } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { PinUnlockModal } from '@/components/books/PinUnlockModal';
import { AppShell } from '@/components/layout/AppShell';
import { pullSyncData } from '@/lib/api/client';
import { BOOK_GENRES } from '@/lib/bookMeta';
import { useAkhorStore } from '@/store/useAkhorStore';

export default function DashboardPage() {
  const user = useAkhorStore((s) => s.user);
  const unlockedPrivate = useAkhorStore((s) => s.unlockedPrivate);
  const setUnlockedPrivate = useAkhorStore((s) => s.setUnlockedPrivate);
  const [showPinModal, setShowPinModal] = useState(false);

  const { data, isLoading, error } = useQuery({
    queryKey: ['sync-pull'],
    queryFn: () => pullSyncData(0),
    enabled: Boolean(user),
  });

  const allBooks = (data?.books || []).filter((b) => !b.isDeleted);
  const lockActive = Boolean(user?.lockModeEnabled) && !unlockedPrivate;
  const visibleBooks = allBooks.filter(
    (b) => (lockActive ? !b.isLocked : true) && b.status !== 'ARCHIVED',
  );
  const lockedCount = allBooks.filter((b) => b.isLocked).length;

  const chapters = (data?.chapters || []).filter((c) => !c.isDeleted);
  const totalWords = chapters.reduce((sum, c) => sum + (c.wordCount || 0), 0);
  const ongoingCount = visibleBooks.filter(
    (b) => b.status === 'IN_PROGRESS' || b.status === 'ONGOING',
  ).length;
  const completedCount = visibleBooks.filter((b) => b.status === 'COMPLETED').length;
  const latestBook = [...visibleBooks].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))[0];

  return (
    <AppShell title="ড্যাশবোর্ড ওভারভিউ">
      {/* Workspace Stats & Recent Activity Summary */}
      <div className="mb-6 grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow)]">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>মোট বই</span>
            <BookMarked className="h-4 w-4 text-[var(--primary)]" />
          </div>
          <p className="serif-font mt-2 text-2xl font-bold">{visibleBooks.length}</p>
          <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
            {ongoingCount} চলমান • {completedCount} সমাপ্ত
          </p>
        </div>

        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow)]">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>মোট অধ্যায় ও শব্দ</span>
            <FileText className="h-4 w-4 text-[var(--primary)]" />
          </div>
          <p className="serif-font mt-2 text-2xl font-bold">{chapters.length}</p>
          <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
            {totalWords.toLocaleString()} words লেখা হয়েছে
          </p>
        </div>

        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow)]">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>সাম্প্রতিক আপডেট</span>
            <Clock className="h-4 w-4 text-[var(--accent-warm)]" />
          </div>
          <p className="serif-font mt-2 truncate text-base font-bold">
            {latestBook ? latestBook.title : 'এখনো কোনো বই নেই'}
          </p>
          <p className="mt-1 text-[11px] text-[var(--text-muted)]">
            {latestBook
              ? new Date(latestBook.updatedAt).toLocaleDateString('bn-BD')
              : 'নতুন গল্প শুরু করুন'}
          </p>
        </div>

        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow)]">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>প্রাইভেট শেল্ফ</span>
            <Lock className="h-4 w-4 text-[var(--primary)]" />
          </div>
          <p className="serif-font mt-2 text-2xl font-bold">{lockedCount}</p>
          {lockedCount > 0 && lockActive ? (
            <button
              type="button"
              onClick={() => setShowPinModal(true)}
              className="mt-1 text-[11px] font-semibold text-[var(--primary)] hover:underline"
            >
              পিন দিয়ে আনলক করুন →
            </button>
          ) : (
            <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
              {unlockedPrivate ? 'আনলক করা আছে' : 'সকল বই দৃশ্যমান'}
            </p>
          )}
        </div>
      </div>

      {/* Header + Quick Action */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h3 className="serif-font text-xl font-bold">সাম্প্রতিক প্রজেক্ট ও বইসমূহ</h3>
        <Link
          href="/library"
          className="inline-flex items-center gap-2 rounded-xl bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-[var(--surface)] hover:bg-[var(--primary-hover)]"
        >
          <Plus className="h-4 w-4" />
          নতুন বই / লাইব্রেরি
        </Link>
      </div>

      {isLoading && (
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center text-sm text-[var(--text-muted)]">
          ক্লাউড থেকে আপনার বই লোড হচ্ছে...
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-[var(--error)]/30 bg-[var(--error)]/10 p-5 text-sm text-[var(--error)]">
          ক্লাউড ডেটা লোড করতে সমস্যা হয়েছে। দয়া করে ইন্টারনেট সংযোগ ও লগইন যাচাই করুন।
        </div>
      )}

      {!isLoading && !error && visibleBooks.length === 0 && (
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center">
          <p className="text-sm text-[var(--text-muted)]">আপনার অ্যাকাউন্টে দৃশ্যমান কোনো বই নেই।</p>
          <Link
            href="/library"
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[var(--primary)] px-5 py-2.5 text-sm font-semibold text-[var(--surface)]"
          >
            প্রথম বই তৈরি করুন
          </Link>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {visibleBooks.slice(0, 6).map((book) => {
          const bookChapters = chapters
            .filter((c) => c.bookId === book.id)
            .sort((a, b) => a.chapterNumber - b.chapterNumber);
          const targetChapter =
            bookChapters.find((c) => c.id === book.lastEditedChapterId) || bookChapters[0];
          const genreLabel =
            BOOK_GENRES.find((g) => g.key === book.genre)?.label ||
            book.genre.replace(/_/g, ' ');

          return (
            <div
              key={book.id}
              className="flex flex-col justify-between rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow)] transition hover:-translate-y-0.5"
            >
              <div>
                <div className="mb-3 flex items-center justify-between gap-2">
                  <span className="rounded-full bg-[var(--soft-surface)] px-2.5 py-0.5 text-xs font-semibold text-[var(--primary)]">
                    {genreLabel}
                  </span>
                  <span className="text-xs text-[var(--text-muted)]">
                    {bookChapters.length} চ্যাপ্টার
                  </span>
                </div>
                <h4 className="serif-font text-lg font-bold">{book.title}</h4>
                <p className="mt-1 line-clamp-2 text-xs text-[var(--text-muted)]">
                  {book.subtitle || book.description || `লেখক: ${book.authorName}`}
                </p>
              </div>

              <div className="mt-5 flex gap-2">
                {targetChapter ? (
                  <Link
                    href={`/editor/${book.id}/${targetChapter.id}`}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[var(--primary)] px-3 py-2 text-xs font-semibold text-[var(--surface)] hover:bg-[var(--primary-hover)]"
                  >
                    <FileEdit className="h-3.5 w-3.5" />
                    স্টুডিওতে খুলুন
                  </Link>
                ) : (
                  <Link
                    href={`/books/${book.id}`}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[var(--primary)] px-3 py-2 text-xs font-semibold text-[var(--surface)]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    চ্যাপ্টার যোগ করুন
                  </Link>
                )}
                <Link
                  href={`/reader/${book.id}`}
                  className="flex items-center justify-center gap-1 rounded-xl border border-[var(--border)] px-3 py-2 text-xs font-semibold hover:bg-[var(--soft-surface)]"
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  পড়ুন
                </Link>
              </div>
            </div>
          );
        })}
      </div>

      {showPinModal && (
        <PinUnlockModal
          storedPinHash={user?.lockPinHash}
          onUnlocked={() => {
            setUnlockedPrivate(true);
            setShowPinModal(false);
          }}
          onClose={() => setShowPinModal(false)}
        />
      )}
    </AppShell>
  );
}
