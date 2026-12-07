'use client';

import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ChevronLeft, ChevronRight, FileEdit, Lock } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { PinUnlockModal } from '@/components/books/PinUnlockModal';
import { resolveMediaUrl, pullSyncData } from '@/lib/api/client';
import { resolveFontFamilyCss } from '@/lib/fonts';
import { parseRichBlocks } from '@/lib/editor/richBlocks';
import { useAkhorStore, type WebPaperTheme } from '@/store/useAkhorStore';

const READER_THEMES: Record<WebPaperTheme, { bg: string; fg: string; label: string }> = {
  LIGHT: { bg: '#F5F5EF', fg: '#252B26', label: 'Paper Light' },
  SEPIA: { bg: '#F4EBD6', fg: '#3B2E22', label: 'Warm Sepia' },
  DARK: { bg: '#18201B', fg: '#D7E0D4', label: 'Night Ink' },
};

export default function ReaderPage() {
  const params = useParams<{ bookId: string }>();
  const user = useAkhorStore((s) => s.user);
  const preferences = useAkhorStore((s) => s.preferences);
  const paperTheme = useAkhorStore((s) => s.webPaperTheme);
  const setPaperTheme = useAkhorStore((s) => s.setWebPaperTheme);
  const unlockedPrivate = useAkhorStore((s) => s.unlockedPrivate);
  const setUnlockedPrivate = useAkhorStore((s) => s.setUnlockedPrivate);
  const [chapterIndex, setChapterIndex] = useState(0);
  const [showPinModal, setShowPinModal] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['sync-pull'],
    queryFn: () => pullSyncData(0),
    enabled: Boolean(user),
  });

  const book = (data?.books || []).find((b) => b.id === params.bookId && !b.isDeleted);
  const chapters = (data?.chapters || [])
    .filter((c) => c.bookId === params.bookId && !c.isDeleted)
    .sort((a, b) => a.chapterNumber - b.chapterNumber);

  const activeChapter = chapters[chapterIndex];
  const blocks = parseRichBlocks(activeChapter?.contentJson);
  const themeStyle = READER_THEMES[paperTheme];

  return (
    <div
      className="min-h-screen transition-colors"
      style={{ backgroundColor: themeStyle.bg, color: themeStyle.fg }}
    >
      <header className="sticky top-0 z-30 border-b border-black/10 px-4 py-3 backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href={book ? `/books/${book.id}` : '/library'}
              className="rounded-lg border border-current/20 p-2 hover:bg-black/5"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <h1 className="serif-font text-base font-bold">{book?.title || 'Reader'}</h1>
              {activeChapter && (
                <p className="text-xs opacity-75">
                  Chapter {activeChapter.chapterNumber}: {activeChapter.title}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {(Object.keys(READER_THEMES) as WebPaperTheme[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setPaperTheme(key)}
                className={`rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                  paperTheme === key ? 'border-current bg-black/10' : 'border-current/20 opacity-75'
                }`}
              >
                {READER_THEMES[key].label}
              </button>
            ))}
            {activeChapter && book && (
              <Link
                href={`/editor/${book.id}/${activeChapter.id}`}
                className="inline-flex items-center gap-1 rounded-lg border border-current/25 px-2.5 py-1 text-xs font-semibold"
              >
                <FileEdit className="h-3.5 w-3.5" />
                Edit
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-5 py-10">
        {isLoading ? (
          <p className="text-center text-sm opacity-70">লোড হচ্ছে...</p>
        ) : book?.isLocked && user?.lockModeEnabled && !unlockedPrivate ? (
          <div className="rounded-2xl border border-current/20 p-8 text-center">
            <Lock className="mx-auto h-8 w-8 opacity-80" />
            <h2 className="serif-font mt-3 text-xl font-bold">এই বইটি লক করা আছে</h2>
            <p className="mt-1 text-sm opacity-75">পড়তে বা এডিট করতে সিকিউরিটি পিন দিন।</p>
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
        ) : !activeChapter ? (
          <p className="text-center text-sm opacity-70">এই বইয়ে এখনো কোনো অধ্যায় নেই।</p>
        ) : (
          <article
            className="space-y-5"
            style={{
              fontFamily: resolveFontFamilyCss(preferences?.readingFont),
              fontSize: `${preferences?.readingFontSize || 18}px`,
              lineHeight:
                preferences?.readingLineHeight === 'COMPACT'
                  ? 1.5
                  : preferences?.readingLineHeight === 'RELAXED'
                    ? 2.1
                    : 1.85,
            }}
          >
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
                  <blockquote key={b.id} className="border-l-4 border-current/40 pl-4 italic opacity-90">
                    {b.text}
                  </blockquote>
                );
              }
              if (b.type === 'DIVIDER') {
                return <hr key={b.id} className="my-6 border-current/20" />;
              }
              if (b.type === 'IMAGE' && b.imageUri) {
                const imgCaption = b.imageCaption ?? b.caption;
                const imgAlign = b.imageAlignment ?? b.alignment ?? 'CENTER';
                const widthStyle = b.customWidthPx
                  ? `${b.customWidthPx}px`
                  : b.imageSize === 'SMALL'
                    ? '42%'
                    : b.imageSize === 'MEDIUM'
                      ? '70%'
                      : '100%';
                const figureClass =
                  b.wrapMode === 'WRAP_LEFT'
                    ? 'float-left mr-5 mb-3 max-w-[55%]'
                    : b.wrapMode === 'WRAP_RIGHT'
                      ? 'float-right ml-5 mb-3 max-w-[55%]'
                      : imgAlign === 'LEFT'
                        ? 'my-4 text-left'
                        : imgAlign === 'RIGHT'
                          ? 'my-4 text-right'
                          : 'my-4 text-center';
                return (
                  <figure key={b.id} className={figureClass} style={{ width: b.wrapMode === 'BREAK' || !b.wrapMode ? undefined : widthStyle }}>
                    <img
                      src={resolveMediaUrl(b.imageUri)}
                      alt={imgCaption || 'Story illustration'}
                      style={{ width: b.wrapMode === 'BREAK' || !b.wrapMode ? widthStyle : '100%' }}
                      className={`max-h-[520px] max-w-full rounded-xl object-contain shadow-sm ${
                        imgAlign === 'CENTER' && (!b.wrapMode || b.wrapMode === 'BREAK') ? 'mx-auto' : ''
                      }`}
                    />
                    {imgCaption && imgCaption !== 'Story image' && imgCaption !== 'Image' && (
                      <figcaption className="mt-1.5 text-sm italic opacity-75">{imgCaption}</figcaption>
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
      </main>
    </div>
  );
}
