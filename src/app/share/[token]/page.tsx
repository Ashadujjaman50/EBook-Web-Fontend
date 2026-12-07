'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { fetchSharedBook, resolveMediaUrl } from '@/lib/api/client';
import { parseRichBlocks } from '@/lib/editor/richBlocks';
import type { Book, Chapter } from '@/types/akhor';

type PaperTheme = 'LIGHT' | 'SEPIA' | 'DARK';

const PAPER_THEMES: Record<PaperTheme, { bg: string; fg: string; label: string }> = {
  LIGHT: { bg: '#F5F5EF', fg: '#252B26', label: 'Paper Light' },
  SEPIA: { bg: '#F4EBD6', fg: '#3B2E22', label: 'Warm Sepia' },
  DARK: { bg: '#18201B', fg: '#D7E0D4', label: 'Night Ink' },
};

export default function PublicSharedBookPage() {
  const params = useParams<{ token: string }>();
  const [book, setBook] = useState<Book | null>(null);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [chapterIndex, setChapterIndex] = useState(0);
  const [paperTheme, setPaperTheme] = useState<PaperTheme>('LIGHT');

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const res = await fetchSharedBook(params.token);
        if (!cancelled) {
          setBook(res.book);
          setChapters(res.chapters || []);
        }
      } catch {
        if (!cancelled) setError('এই শেয়ার লিংকটি আর পাওয়া যাচ্ছে না।');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [params.token]);

  const theme = PAPER_THEMES[paperTheme];
  const activeChapter = chapters[chapterIndex];
  const blocks = parseRichBlocks(activeChapter?.contentJson);

  return (
    <div
      className="min-h-screen transition-colors"
      style={{ backgroundColor: theme.bg, color: theme.fg }}
    >
      <header className="sticky top-0 z-30 border-b border-current/15 px-4 py-3 backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src="/assets/brand/akhor-logo.png"
              alt="AKHOR"
              className="h-9 w-9 rounded-lg object-cover"
            />
            <div>
              <h1 className="serif-font text-base font-bold">{book?.title || 'AKHOR Reader'}</h1>
              <p className="text-xs opacity-75">
                {book ? `By ${book.authorName}` : 'Shared Story'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {(Object.keys(PAPER_THEMES) as PaperTheme[]).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setPaperTheme(k)}
                className={`rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                  paperTheme === k ? 'border-current bg-black/10' : 'border-current/20 opacity-75'
                }`}
              >
                {PAPER_THEMES[k].label}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-5 py-10">
        {loading ? (
          <p className="text-center text-sm opacity-70">গল্পটি লোড হচ্ছে...</p>
        ) : error || !book ? (
          <p className="text-center text-sm opacity-75">{error || 'বইটি পাওয়া যায়নি।'}</p>
        ) : (
          <>
            {chapterIndex === 0 && (
              <div className="mb-10 border-b border-current/15 pb-8 text-center">
                <h1 className="serif-font text-3xl font-bold">{book.title}</h1>
                {book.subtitle && <p className="mt-2 text-base opacity-80">{book.subtitle}</p>}
                <p className="mt-2 text-xs uppercase tracking-widest opacity-70">
                  By {book.authorName}
                </p>
                {book.description && (
                  <p className="mx-auto mt-4 max-w-xl text-sm italic opacity-80">
                    {book.description}
                  </p>
                )}
              </div>
            )}

            {activeChapter ? (
              <article className="serif-font space-y-5 text-lg leading-[1.9]">
                <p className="text-xs font-semibold uppercase tracking-widest opacity-65">
                  Chapter {activeChapter.chapterNumber}
                </p>
                <h2 className="text-2xl font-bold">{activeChapter.title}</h2>
                <hr className="border-current/15" />

                {blocks.map((b) => {
                  if (b.type === 'HEADING') {
                    return (
                      <h3 key={b.id} className="pt-2 text-xl font-bold">
                        {b.text}
                      </h3>
                    );
                  }
                  if (b.type === 'QUOTE') {
                    return (
                      <blockquote
                        key={b.id}
                        className="border-l-4 border-current/40 pl-4 italic opacity-90"
                      >
                        {b.text}
                      </blockquote>
                    );
                  }
                  if (b.type === 'DIVIDER') {
                    return <hr key={b.id} className="my-6 border-current/20" />;
                  }
                  if (b.type === 'IMAGE' && b.imageUri) {
                    const cap = b.imageCaption ?? b.caption;
                    return (
                      <figure key={b.id} className="my-5 text-center">
                        <img
                          src={resolveMediaUrl(b.imageUri)}
                          alt={cap || 'Story illustration'}
                          className="mx-auto max-h-[520px] max-w-full rounded-xl object-contain shadow-sm"
                        />
                        {cap && cap !== 'Story image' && cap !== 'Image' && (
                          <figcaption className="mt-3 text-sm italic opacity-75">{cap}</figcaption>
                        )}
                      </figure>
                    );
                  }
                  return (
                    <p key={b.id} className="whitespace-pre-wrap">
                      {b.text}
                    </p>
                  );
                })}
              </article>
            ) : (
              <p className="text-center text-sm opacity-75">কোনো অধ্যায় পাওয়া যায়নি।</p>
            )}

            {chapters.length > 1 && (
              <div className="mt-12 flex items-center justify-between border-t border-current/15 pt-6">
                <button
                  type="button"
                  disabled={chapterIndex === 0}
                  onClick={() => setChapterIndex((i) => Math.max(0, i - 1))}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-current/25 px-4 py-2 text-xs font-semibold disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" />
                  আগের অধ্যায়
                </button>
                <span className="text-xs opacity-75">
                  {chapterIndex + 1} / {chapters.length}
                </span>
                <button
                  type="button"
                  disabled={chapterIndex >= chapters.length - 1}
                  onClick={() => setChapterIndex((i) => Math.min(chapters.length - 1, i + 1))}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-current/25 px-4 py-2 text-xs font-semibold disabled:opacity-40"
                >
                  পরবর্তী অধ্যায়
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
