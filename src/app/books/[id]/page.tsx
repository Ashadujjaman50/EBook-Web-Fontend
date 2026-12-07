'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  BookOpen,
  FileEdit,
  Lock,
  MoreVertical,
  Palette,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { BookCoverCard } from '@/components/books/BookCoverCard';
import { CoverDesignerModal } from '@/components/books/CoverDesignerModal';
import { PinUnlockModal } from '@/components/books/PinUnlockModal';
import { AppShell } from '@/components/layout/AppShell';
import { pullSyncData, pushBook, pushChapter } from '@/lib/api/client';
import { toCanonicalDrawableRef } from '@/lib/defaultPlates';
import { useAkhorStore } from '@/store/useAkhorStore';
import type { Chapter } from '@/types/akhor';

export default function BookDetailsPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const user = useAkhorStore((s) => s.user);
  const unlockedPrivate = useAkhorStore((s) => s.unlockedPrivate);
  const setUnlockedPrivate = useAkhorStore((s) => s.setUnlockedPrivate);
  const [creating, setCreating] = useState(false);
  const [showPinModal, setShowPinModal] = useState(false);
  const [openMenuChapterId, setOpenMenuChapterId] = useState<string | null>(null);
  const [renamingChapter, setRenamingChapter] = useState<Chapter | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [deletingChapter, setDeletingChapter] = useState<Chapter | null>(null);
  const [busyAction, setBusyAction] = useState(false);
  const [showCoverModal, setShowCoverModal] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['sync-pull'],
    queryFn: () => pullSyncData(0),
    enabled: Boolean(user),
  });

  const book = (data?.books || []).find((b) => b.id === params.id && !b.isDeleted);
  const chapters = (data?.chapters || [])
    .filter((c) => c.bookId === params.id && !c.isDeleted)
    .sort((a, b) => a.chapterNumber - b.chapterNumber);

  const totalWords = chapters.reduce((sum, c) => sum + (c.wordCount || 0), 0);
  const continueChapter =
    chapters.find((c) => c.id === book?.lastEditedChapterId) || chapters[chapters.length - 1];

  async function handleAddChapter() {
    if (!book) return;
    setCreating(true);
    try {
      const now = Date.now();
      const nextNum = (chapters[chapters.length - 1]?.chapterNumber || 0) + 1;
      const newChapter: Chapter = {
        id: `ch_${now}_${Math.random().toString(36).slice(2, 7)}`,
        bookId: book.id,
        title: `অধ্যায় ${nextNum}`,
        chapterNumber: nextNum,
        contentJson: [{ id: `blk_${now}`, type: 'PARAGRAPH', text: '', alignment: 'LEFT' }],
        wordCount: 0,
        characterCount: 0,
        isRead: false,
        version: 1,
        createdAt: now,
        updatedAt: now,
      };
      await pushChapter(newChapter);
      await queryClient.invalidateQueries({ queryKey: ['sync-pull'] });
      router.push(`/editor/${book.id}/${newChapter.id}`);
    } finally {
      setCreating(false);
    }
  }

  const progressPct = Math.round((book?.lastReadProgress || 0) * 100);

  return (
    <AppShell title={book?.title || 'বইয়ের বিবরণ'}>
      <div className="mb-5 flex items-center justify-between gap-3">
        <Link
          href="/library"
          className="inline-flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-xs font-semibold hover:bg-[var(--soft-surface)]"
        >
          <ArrowLeft className="h-4 w-4" />
          লাইব্রেরিতে ফিরুন
        </Link>
        {book && (
          <span className="rounded-full bg-[var(--soft-surface)] px-3 py-1 text-xs font-semibold text-[var(--primary)]">
            {book.genre}
          </span>
        )}
      </div>

      {isLoading ? (
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center text-sm text-[var(--text-muted)]">
          লোড হচ্ছে...
        </div>
      ) : !book ? (
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center text-sm text-[var(--text-muted)]">
          বইটি পাওয়া যায়নি।
        </div>
      ) : book.isLocked && user?.lockModeEnabled && !unlockedPrivate ? (
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center">
          <Lock className="mx-auto h-8 w-8 text-[var(--primary)]" />
          <h3 className="serif-font mt-3 text-lg font-bold">এই বইটি Private Lock-এ সুরক্ষিত</h3>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            অধ্যায়গুলো দেখতে ও এডিট করতে সিকিউরিটি পিন দিন।
          </p>
          <button
            type="button"
            onClick={() => setShowPinModal(true)}
            className="mt-4 rounded-xl bg-[var(--primary)] px-5 py-2 text-xs font-semibold text-[var(--surface)]"
          >
            পিন দিয়ে আনলক করুন
          </button>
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
        </div>
      ) : (
        /* Two-Column Android-Inspired Book Details + Chapters Layout */
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* LEFT COLUMN: Book Cover, Metadata, Stats, Actions & Synopsis */}
          <div className="space-y-5 lg:col-span-5">
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 text-center shadow-[var(--shadow)]">
              {/* Book Cover Card + Customize Cover */}
              <div className="flex flex-col items-center">
                <BookCoverCard
                  title={book.title}
                  subtitle={book.subtitle}
                  authorName={book.authorName}
                  coverTemplate={book.coverTemplate}
                  coverColorHex={book.coverColorHex}
                  coverImageUri={book.coverImageUri}
                  className="h-64 w-44"
                />
                <button
                  type="button"
                  onClick={() => setShowCoverModal(true)}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--elevated)] px-3 py-1.5 text-xs font-semibold hover:bg-[var(--soft-surface)]"
                >
                  <Palette className="h-3.5 w-3.5 text-[var(--primary)]" />
                  Customize Cover
                </button>
              </div>

              <h1 className="serif-font mt-5 text-2xl font-bold">{book.title}</h1>
              {book.subtitle && (
                <p className="mt-1 text-sm text-[var(--text-muted)]">{book.subtitle}</p>
              )}
              <p className="mt-2 text-xs text-[var(--text-muted)]">
                By {book.authorName} • {book.genre} • Updated{' '}
                {new Date(book.updatedAt).toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                })}
              </p>

              {/* Progress bar */}
              <div className="mt-4 flex items-center gap-3">
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--soft-surface)]">
                  <div
                    className="h-full rounded-full bg-[var(--primary)]"
                    style={{ width: `${Math.max(4, progressPct)}%` }}
                  />
                </div>
                <span className="text-xs font-semibold text-[var(--text-muted)]">
                  {progressPct}%
                </span>
              </div>

              {/* Stats Box */}
              <div className="mt-5 grid grid-cols-3 divide-x divide-[var(--border)] rounded-xl border border-[var(--border)] bg-[var(--elevated)] py-3">
                <div>
                  <p className="text-base font-bold">{totalWords}</p>
                  <p className="text-[11px] text-[var(--text-muted)]">Words</p>
                </div>
                <div>
                  <p className="text-base font-bold">{chapters.length}</p>
                  <p className="text-[11px] text-[var(--text-muted)]">Chapters</p>
                </div>
                <div>
                  <p className="text-sm font-bold">{book.status}</p>
                  <p className="text-[11px] text-[var(--text-muted)]">Status</p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="mt-5 flex items-center gap-2.5">
                {continueChapter ? (
                  <Link
                    href={`/editor/${book.id}/${continueChapter.id}`}
                    className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-4 py-2.5 text-xs font-semibold text-[var(--surface)] hover:bg-[var(--primary-hover)]"
                  >
                    <FileEdit className="h-4 w-4" />
                    Continue Writing
                  </Link>
                ) : (
                  <button
                    type="button"
                    disabled={creating}
                    onClick={handleAddChapter}
                    className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-4 py-2.5 text-xs font-semibold text-[var(--surface)]"
                  >
                    <Plus className="h-4 w-4" />
                    Start Writing
                  </button>
                )}

                <Link
                  href={`/reader/${book.id}`}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--elevated)] px-4 py-2.5 text-xs font-semibold hover:bg-[var(--soft-surface)]"
                >
                  <BookOpen className="h-4 w-4" />
                  Read Book
                </Link>
              </div>

              {book.description && (
                <div className="mt-5 border-t border-[var(--border)] pt-4 text-left">
                  <h3 className="text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]">
                    Synopsis
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-main)]">
                    {book.description}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* RIGHT COLUMN: Chapters List */}
          <div className="lg:col-span-7">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="serif-font text-xl font-bold">Chapters</h3>
              <button
                type="button"
                disabled={creating}
                onClick={handleAddChapter}
                className="inline-flex items-center gap-1.5 rounded-full bg-[var(--soft-surface)] px-4 py-2 text-xs font-semibold text-[var(--primary)] hover:opacity-90"
              >
                <Plus className="h-4 w-4" />
                {creating ? 'Adding...' : 'Add Chapter'}
              </button>
            </div>

            {chapters.length === 0 ? (
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center text-sm text-[var(--text-muted)]">
                এখনো কোনো অধ্যায় নেই। উপরের <strong>+ Add Chapter</strong> বাটনে ক্লিক করে লেখা শুরু
                করুন।
              </div>
            ) : (
              <div className="space-y-3">
                {chapters.map((ch) => (
                  <div
                    key={ch.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm transition hover:border-[var(--primary)]/50"
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--soft-surface)] text-sm font-bold text-[var(--primary)]">
                        {String(ch.chapterNumber).padStart(2, '0')}
                      </div>
                      <div>
                        <h4 className="serif-font text-base font-bold">{ch.title}</h4>
                        <p className="text-xs text-[var(--text-muted)]">
                          {ch.wordCount} words • {ch.characterCount} chars
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <Link
                        href={`/reader/${book.id}`}
                        className="rounded-xl border border-[var(--border)] p-2 text-[var(--text-muted)] hover:bg-[var(--soft-surface)] hover:text-[var(--primary)]"
                        title="Read"
                      >
                        <BookOpen className="h-4 w-4" />
                      </Link>
                      <Link
                        href={`/editor/${book.id}/${ch.id}`}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--primary)] px-3.5 py-2 text-xs font-semibold text-[var(--surface)] hover:bg-[var(--primary-hover)]"
                      >
                        <FileEdit className="h-3.5 w-3.5" />
                        Edit
                      </Link>
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() =>
                            setOpenMenuChapterId((id) => (id === ch.id ? null : ch.id))
                          }
                          className="rounded-xl border border-[var(--border)] p-2 text-[var(--text-muted)] hover:bg-[var(--soft-surface)]"
                          title="Chapter actions"
                        >
                          <MoreVertical className="h-4 w-4" />
                        </button>
                        {openMenuChapterId === ch.id && (
                          <div className="absolute right-0 top-10 z-30 w-36 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1 shadow-lg">
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuChapterId(null);
                                setRenameDraft(ch.title);
                                setRenamingChapter(ch);
                              }}
                              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold hover:bg-[var(--soft-surface)]"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              Rename
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuChapterId(null);
                                setDeletingChapter(ch);
                              }}
                              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold text-[var(--error)] hover:bg-[var(--error)]/10"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Delete
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Rename Chapter Modal */}
      {renamingChapter && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!renameDraft.trim()) return;
              setBusyAction(true);
              try {
                await pushChapter({
                  ...renamingChapter,
                  title: renameDraft.trim(),
                  version: renamingChapter.version + 1,
                  updatedAt: Date.now(),
                });
                await queryClient.invalidateQueries({ queryKey: ['sync-pull'] });
                setRenamingChapter(null);
              } finally {
                setBusyAction(false);
              }
            }}
            className="w-full max-w-sm rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-xl"
          >
            <h3 className="serif-font text-lg font-bold">অধ্যায়ের নাম পরিবর্তন করুন</h3>
            <input
              type="text"
              autoFocus
              required
              value={renameDraft}
              onChange={(e) => setRenameDraft(e.target.value)}
              className="mt-4 w-full rounded-xl border border-[var(--border)] bg-[var(--elevated)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--primary)]"
            />
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRenamingChapter(null)}
                className="rounded-xl border border-[var(--border)] px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyAction}
                className="rounded-xl bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-[var(--surface)]"
              >
                {busyAction ? 'Saving...' : 'Save'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Chapter Confirmation Modal */}
      {deletingChapter && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-xl">
            <h3 className="serif-font text-lg font-bold text-[var(--error)]">
              অধ্যায় ডিলিট কনফার্মেশন
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-[var(--text-muted)]">
              আপনি কি নিশ্চিতভাবে <strong>{deletingChapter.title}</strong> অধ্যায়টি ডিলিট করতে চান?
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingChapter(null)}
                className="rounded-xl border border-[var(--border)] px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyAction}
                onClick={async () => {
                  setBusyAction(true);
                  try {
                    const now = Date.now();
                    await pushChapter({
                      ...deletingChapter,
                      isDeleted: true,
                      deletedAt: now,
                      version: deletingChapter.version + 1,
                      updatedAt: now,
                    } as Chapter & { deletedAt: number });
                    await queryClient.invalidateQueries({ queryKey: ['sync-pull'] });
                    setDeletingChapter(null);
                  } finally {
                    setBusyAction(false);
                  }
                }}
                className="rounded-xl bg-[var(--error)] px-4 py-2 text-xs font-semibold text-white"
              >
                {busyAction ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
      {showCoverModal && book && (
        <CoverDesignerModal
          title={book.title}
          subtitle={book.subtitle}
          authorName={book.authorName}
          initialTemplate={book.coverTemplate}
          initialColorHex={book.coverColorHex}
          initialCoverImageUri={book.coverImageUri}
          onSave={async (next) => {
            await pushBook({
              ...book,
              coverTemplate: next.coverTemplate,
              coverColorHex: next.coverColorHex,
              coverImageUri: next.coverImageUri
                ? toCanonicalDrawableRef(next.coverImageUri)
                : null,
              version: book.version + 1,
              updatedAt: Date.now(),
            });
            await queryClient.invalidateQueries({ queryKey: ['sync-pull'] });
          }}
          onClose={() => setShowCoverModal(false)}
        />
      )}
    </AppShell>
  );
}
