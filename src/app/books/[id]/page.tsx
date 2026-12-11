'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  BookOpen,
  Check,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  FileEdit,
  FileText,
  Lock,
  MoreVertical,
  Palette,
  Pencil,
  Plus,
  Printer,
  Share2,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { BookCoverCard } from '@/components/books/BookCoverCard';
import { CoverDesignerModal } from '@/components/books/CoverDesignerModal';
import { CreateBookModal } from '@/components/books/CreateBookModal';
import { PinUnlockModal } from '@/components/books/PinUnlockModal';
import { AppShell } from '@/components/layout/AppShell';
import { createBookShareLink, pullSyncData, pushBook, pushChapter } from '@/lib/api/client';
import { BOOK_GENRES, BOOK_STATUSES, BOOK_TYPES } from '@/lib/bookMeta';
import { toCanonicalDrawableRef } from '@/lib/defaultPlates';
import {
  exportBookAsHtml,
  exportBookAsPdf,
  exportBookAsPlainText,
  printBook,
} from '@/lib/exportBook';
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
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [showBookOptionsModal, setShowBookOptionsModal] = useState(false);
  const [confirmDeleteBook, setConfirmDeleteBook] = useState(false);

  // Share Modal state
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [shareError, setShareError] = useState<string | null>(null);
  const [sharingBusy, setSharingBusy] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);

  // Edit Book Details Modal state
  const [showEditBookModal, setShowEditBookModal] = useState(false);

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

  const readChaptersCount = chapters.filter((c) => c.isRead).length;
  const computedProgress =
    chapters.length > 0
      ? Math.max(book?.lastReadProgress || 0, readChaptersCount / chapters.length)
      : book?.lastReadProgress || 0;
  const progressPct = Math.min(100, Math.max(0, Math.round(computedProgress * 100)));
  const statusLabel = book
    ? BOOK_STATUSES.find((s) => s.key === book.status)?.label ||
      (book.status === 'ONGOING' ? 'In Progress' : book.status.replace(/_/g, ' '))
    : '';
  const genreLabel = book
    ? BOOK_GENRES.find((g) => g.key === book.genre)?.label || book.genre.replace(/_/g, ' ')
    : '';
  const bookTypeLabel = book
    ? BOOK_TYPES.find((t) => t.key === book.bookType)?.label ||
      (book.bookType || 'Book').replace(/_/g, ' ')
    : '';

  function openEditBookModal() {
    if (!book) return;
    setShowEditBookModal(true);
  }

  async function handleShareBook() {
    if (!book) return;
    setSharingBusy(true);
    setShareError(null);
    try {
      const { shareToken } = await createBookShareLink(book.id, { book, chapters });
      const url = `${window.location.origin}/share/${shareToken}`;
      setShareUrl(url);
      setCopiedShare(false);
    } catch (err) {
      setShareError(
        err instanceof Error ? err.message : 'শেয়ার লিংক তৈরি করা যায়নি। আবার চেষ্টা করুন।',
      );
    } finally {
      setSharingBusy(false);
    }
  }

  async function handleToggleArchiveBook() {
    if (!book) return;
    setBusyAction(true);
    try {
      const nextStatus = book.status === 'ARCHIVED' ? 'IN_PROGRESS' : 'ARCHIVED';
      await pushBook({
        ...book,
        status: nextStatus,
        version: book.version + 1,
        updatedAt: Date.now(),
      });
      await queryClient.invalidateQueries({ queryKey: ['sync-pull'] });
      setShowBookOptionsModal(false);
    } finally {
      setBusyAction(false);
    }
  }

  async function handleTogglePrivateBook() {
    if (!book) return;
    setBusyAction(true);
    try {
      await pushBook({
        ...book,
        isLocked: !book.isLocked,
        version: book.version + 1,
        updatedAt: Date.now(),
      });
      await queryClient.invalidateQueries({ queryKey: ['sync-pull'] });
      setShowBookOptionsModal(false);
    } finally {
      setBusyAction(false);
    }
  }

  async function handleConfirmDeleteBook() {
    if (!book) return;
    setBusyAction(true);
    try {
      const now = Date.now();
      await pushBook({
        ...book,
        isDeleted: true,
        deletedAt: now,
        version: book.version + 1,
        updatedAt: now,
      } as typeof book & { deletedAt: number });
      await queryClient.invalidateQueries({ queryKey: ['sync-pull'] });
      setConfirmDeleteBook(false);
      router.push('/library');
    } finally {
      setBusyAction(false);
    }
  }

  return (
    <AppShell title={book?.title || 'বইয়ের বিবরণ'}>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/library"
          className="inline-flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-xs font-semibold hover:bg-[var(--soft-surface)]"
        >
          <ArrowLeft className="h-4 w-4" />
          লাইব্রেরিতে ফিরুন
        </Link>
        {book && !(book.isLocked && user?.lockModeEnabled && !unlockedPrivate) && (
          <div className="flex items-center gap-2">
            {/* Print Button (left of Export) */}
            <button
              type="button"
              onClick={() => printBook(book, chapters)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-xs font-semibold hover:bg-[var(--soft-surface)]"
            >
              <Printer className="h-3.5 w-3.5 text-[var(--primary)]" />
              <span>Print</span>
            </button>

            {/* Export Dropdown (PDF direct download, HTML, Plain Text) */}
            <div className="relative">
              <button
                type="button"
                disabled={exportingPdf}
                onClick={() => setShowExportMenu((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-xs font-semibold hover:bg-[var(--soft-surface)] disabled:opacity-60"
              >
                <Download className="h-3.5 w-3.5 text-[var(--primary)]" />
                <span>{exportingPdf ? 'Exporting PDF...' : 'Export'}</span>
              </button>
              {showExportMenu && (
                <div className="absolute right-0 top-10 z-40 w-44 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1.5 shadow-xl">
                  <button
                    type="button"
                    onClick={async () => {
                      setShowExportMenu(false);
                      setExportingPdf(true);
                      try {
                        await exportBookAsPdf(book, chapters);
                      } finally {
                        setExportingPdf(false);
                      }
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold hover:bg-[var(--soft-surface)]"
                  >
                    <FileText className="h-3.5 w-3.5 text-[var(--primary)]" />
                    Export as PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowExportMenu(false);
                      exportBookAsHtml(book, chapters);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold hover:bg-[var(--soft-surface)]"
                  >
                    <FileText className="h-3.5 w-3.5 text-[var(--primary)]" />
                    Export as HTML
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowExportMenu(false);
                      exportBookAsPlainText(book, chapters);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold hover:bg-[var(--soft-surface)]"
                  >
                    <FileText className="h-3.5 w-3.5 text-[var(--primary)]" />
                    Plain Text (.txt)
                  </button>
                </div>
              )}
            </div>

            {/* Share Public Readable Link Button */}
            <button
              type="button"
              disabled={sharingBusy}
              onClick={() => void handleShareBook()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--primary)] px-3.5 py-2 text-xs font-semibold text-[var(--surface)] hover:bg-[var(--primary-hover)] disabled:opacity-60"
            >
              <Share2 className="h-3.5 w-3.5" />
              <span>{sharingBusy ? 'Creating...' : 'Share'}</span>
            </button>
          </div>
        )}
      </div>

      {shareError && (
        <div className="mb-4 flex items-center justify-between rounded-xl border border-[var(--error)]/40 bg-[var(--error)]/10 px-4 py-2.5 text-xs text-[var(--error)]">
          <span>{shareError}</span>
          <button type="button" onClick={() => setShareError(null)} className="ml-3">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {book?.status === 'ARCHIVED' && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--primary)]/35 bg-[var(--soft-surface)]/55 px-4 py-3 text-xs">
          <div className="flex items-center gap-2 font-semibold text-[var(--text-main)]">
            <Archive className="h-4 w-4 text-[var(--primary)]" />
            <span>
              এই বইটি আর্কাইভ করা আছে — এটি আপনার অ্যাক্টিভ লাইব্রেরির বদলে <strong>Archived</strong>{' '}
              ট্যাবে সংরক্ষিত আছে।
            </span>
          </div>
          <button
            type="button"
            disabled={busyAction}
            onClick={() => void handleToggleArchiveBook()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--primary)] px-3.5 py-1.5 text-xs font-semibold text-[var(--surface)] hover:bg-[var(--primary-hover)] disabled:opacity-60"
          >
            <ArchiveRestore className="h-3.5 w-3.5" />
            <span>{busyAction ? 'Restoring...' : 'Restore to Library'}</span>
          </button>
        </div>
      )}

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
            <div className="relative rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 text-center shadow-[var(--shadow)]">
              {/* Top-Right Book Options Menu Icon */}
              <button
                type="button"
                onClick={() => setShowBookOptionsModal(true)}
                title="Book Options"
                className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--elevated)] text-[var(--text-main)] transition hover:bg-[var(--soft-surface)] hover:text-[var(--primary)]"
              >
                <Pencil className="h-4 w-4" />
              </button>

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
                By {book.authorName} • {genreLabel} • Updated{' '}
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
                    style={{ width: `${progressPct > 0 ? Math.max(4, progressPct) : 0}%` }}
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
                  <p className="text-sm font-bold">{statusLabel}</p>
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
                        href={`/reader/${book.id}?chapter=${ch.id}`}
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
      {/* Book Options Menu Modal (Android-style sheet without Export Book) */}
      {showBookOptionsModal && book && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
          onClick={() => setShowBookOptionsModal(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header with mini cover + title + bookType · chapters */}
            <div className="mb-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3.5">
                <BookCoverCard
                  title={book.title}
                  subtitle={book.subtitle}
                  authorName={book.authorName}
                  coverTemplate={book.coverTemplate}
                  coverColorHex={book.coverColorHex}
                  coverImageUri={book.coverImageUri}
                  className="h-14 w-10 shrink-0 rounded-lg text-[5px]"
                />
                <div className="min-w-0">
                  <h3 className="serif-font truncate text-base font-bold">{book.title}</h3>
                  <p className="text-xs text-[var(--text-muted)]">
                    {bookTypeLabel} · {chapters.length}{' '}
                    {chapters.length === 1 ? 'chapter' : 'chapters'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowBookOptionsModal(false)}
                className="rounded-xl p-1.5 text-[var(--text-muted)] hover:bg-[var(--soft-surface)]"
                title="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Grouped Options Card */}
            <div className="divide-y divide-[var(--border)] overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--elevated)]">
              {/* 1. Edit Book Details */}
              <button
                type="button"
                disabled={busyAction}
                onClick={() => {
                  setShowBookOptionsModal(false);
                  openEditBookModal();
                }}
                className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition hover:bg-[var(--soft-surface)]"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--soft-surface)] text-[var(--primary)]">
                  <Pencil className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold">Edit Book Details</div>
                  <div className="text-xs text-[var(--text-muted)]">
                    Update title, genre, type, or synopsis
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
              </button>

              {/* 2. Change Cover */}
              <button
                type="button"
                disabled={busyAction}
                onClick={() => {
                  setShowBookOptionsModal(false);
                  setShowCoverModal(true);
                }}
                className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition hover:bg-[var(--soft-surface)]"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--soft-surface)] text-[var(--primary)]">
                  <Palette className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold">Change Cover</div>
                  <div className="text-xs text-[var(--text-muted)]">
                    Customize cover template, color, or image
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
              </button>

              {/* 3. Archive / Unarchive Book */}
              <button
                type="button"
                disabled={busyAction}
                onClick={() => void handleToggleArchiveBook()}
                className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition hover:bg-[var(--soft-surface)] disabled:opacity-60"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--soft-surface)] text-[var(--primary)]">
                  <Archive className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold">
                    {book.status === 'ARCHIVED' ? 'Unarchive Book' : 'Archive Book'}
                  </div>
                  <div className="text-xs text-[var(--text-muted)]">
                    {book.status === 'ARCHIVED'
                      ? 'Restore to your active bookshelf'
                      : 'Move out of your active bookshelf'}
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
              </button>

              {/* 4. Move to Private / Remove from Private */}
              <button
                type="button"
                disabled={busyAction}
                onClick={() => void handleTogglePrivateBook()}
                className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition hover:bg-[var(--soft-surface)] disabled:opacity-60"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--soft-surface)] text-[var(--primary)]">
                  {book.isLocked ? <Unlock className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold">
                    {book.isLocked ? 'Remove from Private' : 'Move to Private'}
                  </div>
                  <div className="text-xs text-[var(--text-muted)]">
                    {book.isLocked
                      ? `Show in main library (${genreLabel} kept)`
                      : `Hide in Private category (${genreLabel} kept)`}
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
              </button>
            </div>

            {/* Separate Danger Card: Delete Book */}
            <button
              type="button"
              disabled={busyAction}
              onClick={() => {
                setShowBookOptionsModal(false);
                setConfirmDeleteBook(true);
              }}
              className="mt-3 flex w-full items-center gap-3.5 rounded-2xl border border-[var(--error)]/30 bg-[var(--error)]/10 px-4 py-3.5 text-left transition hover:bg-[var(--error)]/15"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--error)]/15 text-[var(--error)]">
                <Trash2 className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-[var(--error)]">Delete Book</div>
                <div className="text-xs text-[var(--text-muted)]">
                  Permanently remove this book and its chapters
                </div>
              </div>
            </button>
          </div>
        </div>
      )}

      {/* Delete Book Confirmation Modal */}
      {confirmDeleteBook && book && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-2xl">
            <h3 className="serif-font text-lg font-bold text-[var(--error)]">
              বই ডিলিট কনফার্মেশন
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-[var(--text-muted)]">
              আপনি কি নিশ্চিতভাবে <strong>{book.title}</strong> এবং এর সব অধ্যায় ডিলিট করতে চান?
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteBook(false)}
                className="rounded-xl border border-[var(--border)] px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyAction}
                onClick={() => void handleConfirmDeleteBook()}
                className="rounded-xl bg-[var(--error)] px-4 py-2 text-xs font-semibold text-white"
              >
                {busyAction ? 'Deleting...' : 'Delete Book'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Share Readable Link Modal */}
      {shareUrl && book && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-2xl">
            <h3 className="serif-font text-lg font-bold">Share Book Link</h3>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              এই পাবলিক রিডেবল লিংকটি Facebook, WhatsApp বা যেকোনো সোশ্যাল মিডিয়ায় শেয়ার করলে
              যেকেউ লগইন ছাড়াই বইটি পড়তে পারবে।
            </p>
            <div className="mt-4 flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={shareUrl}
                className="flex-1 rounded-xl border border-[var(--border)] bg-[var(--elevated)] px-3 py-2 text-xs outline-none"
              />
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard.writeText(shareUrl);
                  setCopiedShare(true);
                }}
                className="inline-flex items-center gap-1 rounded-xl bg-[var(--primary)] px-3.5 py-2 text-xs font-semibold text-[var(--surface)]"
              >
                {copiedShare ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedShare ? 'Copied' : 'Copy'}</span>
              </button>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <a
                href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`}
                target="_blank"
                rel="noreferrer"
                className="rounded-xl border border-[var(--border)] bg-[var(--elevated)] px-3 py-1.5 text-xs font-semibold hover:bg-[var(--soft-surface)]"
              >
                Facebook
              </a>
              <a
                href={`https://wa.me/?text=${encodeURIComponent(`${book.title} — ${shareUrl}`)}`}
                target="_blank"
                rel="noreferrer"
                className="rounded-xl border border-[var(--border)] bg-[var(--elevated)] px-3 py-1.5 text-xs font-semibold hover:bg-[var(--soft-surface)]"
              >
                WhatsApp
              </a>
              <a
                href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(book.title)}&url=${encodeURIComponent(shareUrl)}`}
                target="_blank"
                rel="noreferrer"
                className="rounded-xl border border-[var(--border)] bg-[var(--elevated)] px-3 py-1.5 text-xs font-semibold hover:bg-[var(--soft-surface)]"
              >
                X / Twitter
              </a>
              <a
                href={shareUrl}
                target="_blank"
                rel="noreferrer"
                className="ml-auto inline-flex items-center gap-1 rounded-xl border border-[var(--border)] px-3 py-1.5 text-xs font-semibold text-[var(--primary)] hover:bg-[var(--soft-surface)]"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Preview
              </a>
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setShareUrl(null)}
                className="rounded-xl border border-[var(--border)] px-4 py-2 text-xs font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Book Details Modal (Unified with Create New Book modal, without Private Shelf Lock) */}
      {showEditBookModal && book && (
        <CreateBookModal initialBook={book} onClose={() => setShowEditBookModal(false)} />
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
