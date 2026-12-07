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

export function CreateBookModal({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const user = useAkhorStore((s) => s.user);

  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [authorName, setAuthorName] = useState(
    user?.authorDisplayName || user?.displayName || 'Me',
  );
  const [description, setDescription] = useState('');
  const [bookType, setBookType] = useState<string>('NOVEL');
  const [genre, setGenre] = useState<string>('LITERARY_FICTION');
  const [status, setStatus] = useState<string>('IN_PROGRESS');

  const [coverTemplate, setCoverTemplate] = useState('CLASSIC_SPINE');
  const [coverColorHex, setCoverColorHex] = useState('#596B58|#FFFDF9');
  const [coverImageUri, setCoverImageUri] = useState<string | null>(null);
  const [showCoverDesigner, setShowCoverDesigner] = useState(false);
  const [creating, setCreating] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setCreating(true);
    try {
      const now = Date.now();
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
      setCreating(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-4xl rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
          <h2 className="serif-font text-xl font-bold">Create New Book</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--soft-surface)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Side-by-Side 2-Column Layout (No Scroll on Desktop) */}
        <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-12">
          {/* LEFT COLUMN: Cover Preview + Text Fields */}
          <div className="space-y-3 md:col-span-5">
            <div className="flex items-center gap-4 rounded-2xl border border-[var(--border)] bg-[var(--elevated)] p-3.5">
              <BookCoverCard
                title={title || 'Untitled Story'}
                subtitle={subtitle}
                authorName={authorName}
                coverTemplate={coverTemplate}
                coverColorHex={coverColorHex}
                coverImageUri={coverImageUri}
                className="h-36 w-24 shrink-0"
              />
              <div className="min-w-0 flex-1">
                <h3 className="serif-font text-sm font-bold">Book Cover</h3>
                <p className="mt-0.5 text-[11px] leading-snug text-[var(--text-muted)]">
                  Template, palette, default scene or photo.
                </p>
                <button
                  type="button"
                  onClick={() => setShowCoverDesigner(true)}
                  className="mt-2.5 inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold hover:bg-[var(--soft-surface)]"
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
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--elevated)] px-3.5 py-2 text-sm outline-none focus:border-[var(--primary)]"
            />
            <input
              type="text"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder="Subtitle (optional)"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--elevated)] px-3.5 py-2 text-sm outline-none focus:border-[var(--primary)]"
            />
            <input
              type="text"
              value={authorName}
              onChange={(e) => setAuthorName(e.target.value)}
              placeholder="Author Name (optional)"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--elevated)] px-3.5 py-2 text-sm outline-none focus:border-[var(--primary)]"
            />
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short Description (optional)"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--elevated)] px-3.5 py-2 text-sm outline-none focus:border-[var(--primary)]"
            />
          </div>

          {/* RIGHT COLUMN: Book Type, Genre, Status & Submit */}
          <div className="flex flex-col justify-between space-y-4 md:col-span-7">
            <div className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-[var(--text-muted)]">Book Type</label>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {BOOK_TYPES.map((t) => (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => setBookType(t.key)}
                      className={`rounded-xl border px-2.5 py-1 text-xs font-semibold ${
                        bookType === t.key
                          ? 'border-[var(--primary)] bg-[var(--soft-surface)] text-[var(--primary)]'
                          : 'border-[var(--border)] text-[var(--text-muted)]'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-[var(--text-muted)]">Genre</label>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {BOOK_GENRES.map((g) => (
                    <button
                      key={g.key}
                      type="button"
                      onClick={() => setGenre(g.key)}
                      className={`rounded-xl border px-2.5 py-1 text-xs font-semibold ${
                        genre === g.key
                          ? 'border-[var(--primary)] bg-[var(--soft-surface)] text-[var(--primary)]'
                          : 'border-[var(--border)] text-[var(--text-muted)]'
                      }`}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-[var(--text-muted)]">Status</label>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {BOOK_STATUSES.map((s) => (
                    <button
                      key={s.key}
                      type="button"
                      onClick={() => setStatus(s.key)}
                      className={`rounded-xl border px-3 py-1 text-xs font-semibold ${
                        status === s.key
                          ? 'border-[var(--primary)] bg-[var(--soft-surface)] text-[var(--primary)]'
                          : 'border-[var(--border)] text-[var(--text-muted)]'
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
              disabled={creating || !title.trim()}
              className="w-full rounded-xl bg-[var(--primary)] py-3 text-sm font-semibold text-[var(--surface)] hover:bg-[var(--primary-hover)] disabled:opacity-60"
            >
              {creating ? 'Creating Book...' : 'Create Book & Start Writing'}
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
