'use client';

import { useQueryClient } from '@tanstack/react-query';
import { Palette, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { BookCoverCard } from '@/components/books/BookCoverCard';
import { CoverDesignerModal } from '@/components/books/CoverDesignerModal';
import { pushBook, pushChapter } from '@/lib/api/client';
import { BOOK_GENRES, BOOK_STATUSES, BOOK_TYPES } from '@/lib/bookMeta';
import { toCanonicalDrawableRef } from '@/lib/defaultPlates';
import { useAkhorStore } from '@/store/useAkhorStore';
import type { Book, Chapter } from '@/types/akhor';

export function CreateBookModal({
  initialBook,
  onClose,
}: {
  initialBook?: Book;
  onClose: () => void;
}) {
  const isEditMode = Boolean(initialBook);
  const router = useRouter();
  const queryClient = useQueryClient();
  const user = useAkhorStore((s) => s.user);

  const [title, setTitle] = useState(initialBook?.title || '');
  const [subtitle, setSubtitle] = useState(initialBook?.subtitle || '');
  const [authorName, setAuthorName] = useState(
    initialBook?.authorName || user?.authorDisplayName || user?.displayName || 'Me',
  );
  const [description, setDescription] = useState(initialBook?.description || '');
  const [bookType, setBookType] = useState<string>(initialBook?.bookType || 'NOVEL');
  const [genre, setGenre] = useState<string>(initialBook?.genre || 'LITERARY_FICTION');
  const [status, setStatus] = useState<string>(
    initialBook?.status === 'ONGOING' ? 'IN_PROGRESS' : initialBook?.status || 'IN_PROGRESS',
  );

  const [coverTemplate, setCoverTemplate] = useState(
    initialBook?.coverTemplate || 'CLASSIC_SPINE',
  );
  const [coverColorHex, setCoverColorHex] = useState(
    initialBook?.coverColorHex || '#596B58|#FFFDF9',
  );
  const [coverImageUri, setCoverImageUri] = useState<string | null>(
    initialBook?.coverImageUri || null,
  );
  const [showCoverDesigner, setShowCoverDesigner] = useState(false);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      const now = Date.now();
      if (initialBook) {
        await pushBook({
          ...initialBook,
          title: title.trim(),
          subtitle: subtitle.trim(),
          description: description.trim(),
          genre,
          bookType,
          coverTemplate,
          coverColorHex,
          coverImageUri: coverImageUri ? toCanonicalDrawableRef(coverImageUri) : null,
          authorName: authorName.trim() || initialBook.authorName || 'Me',
          status,
          version: initialBook.version + 1,
          updatedAt: now,
        });
        await queryClient.invalidateQueries({ queryKey: ['sync-pull'] });
        onClose();
        return;
      }

      const bookId = `book_${now}_${Math.random().toString(36).slice(2, 7)}`;
      const chapterId = `ch_${now}_${Math.random().toString(36).slice(2, 7)}`;

      const book: Book = {
        id: bookId,
        title: title.trim(),
        subtitle: subtitle.trim(),
        description: description.trim(),
        genre,
        bookType,
        coverTemplate,
        coverColorHex,
        coverImageUri: coverImageUri ? toCanonicalDrawableRef(coverImageUri) : null,
        authorName: authorName.trim() || user?.authorDisplayName || 'Me',
        status,
        lastReadProgress: 0,
        lastEditedChapterId: chapterId,
        isLocked: false,
        version: 1,
        createdAt: now,
        updatedAt: now,
      };

      const ch1: Chapter = {
        id: chapterId,
        bookId,
        title: 'অধ্যায় ১',
        chapterNumber: 1,
        contentJson: [{ id: `blk_${now}`, type: 'PARAGRAPH', text: '', alignment: 'LEFT' }],
        wordCount: 0,
        characterCount: 0,
        isRead: false,
        version: 1,
        createdAt: now,
        updatedAt: now,
      };

      await pushBook(book);
      await pushChapter(ch1);
      await queryClient.invalidateQueries({ queryKey: ['sync-pull'] });
      onClose();
      router.push(`/editor/${bookId}/${chapterId}`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
      <form
        onSubmit={handleSubmit}
        className="flex min-h-[640px] w-full max-w-5xl flex-col rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-7 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[var(--border)] pb-4">
          <h2 className="serif-font text-2xl font-bold">
            {isEditMode ? 'Edit Book Details' : 'Create New Book'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--soft-surface)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Balanced 50/50 2-Column Layout */}
        <div className="mt-6 grid flex-1 grid-cols-1 gap-8 md:grid-cols-2">
          {/* LEFT COLUMN: Expanded Cover Preview + Text Fields */}
          <div className="flex flex-col gap-3.5">
            <div className="flex flex-1 min-h-[235px] items-center gap-5 rounded-2xl border border-[var(--border)] bg-[var(--elevated)] p-5">
              <BookCoverCard
                title={title || 'Untitled Story'}
                subtitle={subtitle}
                authorName={authorName}
                coverTemplate={coverTemplate}
                coverColorHex={coverColorHex}
                coverImageUri={coverImageUri}
                className="h-52 w-36 shrink-0"
              />
              <div className="min-w-0 flex-1">
                <h3 className="serif-font text-base font-bold">Book Cover</h3>
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
                  Template, palette, default scene or photo.
                </p>
                <button
                  type="button"
                  onClick={() => setShowCoverDesigner(true)}
                  className="mt-3.5 inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-xs font-semibold hover:bg-[var(--soft-surface)]"
                >
                  <Palette className="h-3.5 w-3.5 text-[var(--primary)]" />
                  Customize Cover
                </button>
              </div>
            </div>

            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Book Title"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--elevated)] px-4 py-2.5 text-sm outline-none focus:border-[var(--primary)]"
            />
            <input
              type="text"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder="Subtitle (optional)"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--elevated)] px-4 py-2.5 text-sm outline-none focus:border-[var(--primary)]"
            />
            <input
              type="text"
              value={authorName}
              onChange={(e) => setAuthorName(e.target.value)}
              placeholder="Author Name (optional)"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--elevated)] px-4 py-2.5 text-sm outline-none focus:border-[var(--primary)]"
            />
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short Description (optional)"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--elevated)] px-4 py-2.5 text-sm outline-none focus:border-[var(--primary)]"
            />
          </div>

          {/* RIGHT COLUMN: Book Type, Genre, Status & Submit */}
          <div className="flex flex-col justify-between gap-6">
            <div className="space-y-5">
              <div>
                <label className="text-xs font-semibold text-[var(--text-muted)]">Book Type</label>
                <div className="mt-2 flex flex-wrap gap-2">
                  {BOOK_TYPES.map((t) => (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => setBookType(t.key)}
                      className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                        bookType === t.key
                          ? 'border-[var(--primary)] bg-[var(--soft-surface)] text-[var(--primary)]'
                          : 'border-[var(--border)] text-[var(--text-muted)] hover:border-[var(--primary)]/50'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-[var(--text-muted)]">Genre</label>
                <div className="mt-2 flex flex-wrap gap-2">
                  {BOOK_GENRES.map((g) => (
                    <button
                      key={g.key}
                      type="button"
                      onClick={() => setGenre(g.key)}
                      className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                        genre === g.key
                          ? 'border-[var(--primary)] bg-[var(--soft-surface)] text-[var(--primary)]'
                          : 'border-[var(--border)] text-[var(--text-muted)] hover:border-[var(--primary)]/50'
                      }`}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-[var(--text-muted)]">Status</label>
                <div className="mt-2 flex flex-wrap gap-2">
                  {BOOK_STATUSES.map((s) => (
                    <button
                      key={s.key}
                      type="button"
                      onClick={() => setStatus(s.key)}
                      className={`rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition ${
                        status === s.key
                          ? 'border-[var(--primary)] bg-[var(--soft-surface)] text-[var(--primary)]'
                          : 'border-[var(--border)] text-[var(--text-muted)] hover:border-[var(--primary)]/50'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={saving || !title.trim()}
              className="w-full rounded-xl bg-[#596B58] py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#495948] disabled:opacity-75"
            >
              {isEditMode
                ? saving
                  ? 'Saving Changes...'
                  : 'Save Changes'
                : saving
                  ? 'Creating Book...'
                  : 'Create Book & Start Writing'}
            </button>
          </div>
        </div>
      </form>

      {showCoverDesigner && (
        <CoverDesignerModal
          title={title || 'Your Story Title'}
          subtitle={subtitle}
          authorName={authorName}
          initialTemplate={coverTemplate}
          initialColorHex={coverColorHex}
          initialCoverImageUri={coverImageUri}
          onSave={(next) => {
            setCoverTemplate(next.coverTemplate);
            setCoverColorHex(next.coverColorHex);
            setCoverImageUri(next.coverImageUri);
          }}
          onClose={() => setShowCoverDesigner(false)}
        />
      )}
    </div>
  );
}
