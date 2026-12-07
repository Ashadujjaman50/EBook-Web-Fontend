'use client';

import { useQuery } from '@tanstack/react-query';
import { Lock } from 'lucide-react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { PinUnlockModal } from '@/components/books/PinUnlockModal';
import { DocsWritingStudio } from '@/components/editor/DocsWritingStudio';
import { pullSyncData } from '@/lib/api/client';
import { useAkhorStore } from '@/store/useAkhorStore';

export default function ChapterEditorPage() {
  const params = useParams<{ bookId: string; chapterId: string }>();
  const router = useRouter();
  const user = useAkhorStore((s) => s.user);
  const authReady = useAkhorStore((s) => s.authReady);
  const unlockedPrivate = useAkhorStore((s) => s.unlockedPrivate);
  const setUnlockedPrivate = useAkhorStore((s) => s.setUnlockedPrivate);
  const [showPinModal, setShowPinModal] = useState(false);

  useEffect(() => {
    if (authReady && !user) {
      router.replace('/login');
    }
  }, [authReady, router, user]);

  const { data, isLoading } = useQuery({
    queryKey: ['sync-pull'],
    queryFn: () => pullSyncData(0),
    enabled: Boolean(user),
    refetchOnMount: 'always',
  });

  const book = (data?.books || []).find((b) => b.id === params.bookId && !b.isDeleted);
  const chapter = (data?.chapters || []).find(
    (c) => c.id === params.chapterId && c.bookId === params.bookId && !c.isDeleted,
  );

  if (isLoading || !authReady) {
    if (book?.isLocked && user?.lockModeEnabled && !unlockedPrivate) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[var(--docs-canvas)] p-6 text-center">
        <Lock className="h-8 w-8 text-[var(--primary)]" />
        <p className="serif-font text-lg font-bold">এই বইটি Private Lock-এ সুরক্ষিত</p>
        <button
          type="button"
          onClick={() => setShowPinModal(true)}
          className="rounded-xl bg-[var(--primary)] px-5 py-2 text-xs font-semibold text-[var(--surface)]"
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
    );
  }

  return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--docs-canvas)] text-sm text-[var(--text-muted)]">
        Google Docs স্টুডিও লোড হচ্ছে...
      </div>
    );
  }

  if (!chapter) {
    if (book?.isLocked && user?.lockModeEnabled && !unlockedPrivate) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[var(--docs-canvas)] p-6 text-center">
        <Lock className="h-8 w-8 text-[var(--primary)]" />
        <p className="serif-font text-lg font-bold">এই বইটি Private Lock-এ সুরক্ষিত</p>
        <button
          type="button"
          onClick={() => setShowPinModal(true)}
          className="rounded-xl bg-[var(--primary)] px-5 py-2 text-xs font-semibold text-[var(--surface)]"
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
    );
  }

  return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[var(--docs-canvas)] p-6 text-center">
        <p className="text-sm text-[var(--text-muted)]">চ্যাপ্টারটি পাওয়া যায়নি।</p>
        <Link
          href={book ? `/books/${book.id}` : '/library'}
          className="rounded-xl bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-[var(--surface)]"
        >
          ফিরে যান
        </Link>
      </div>
    );
  }

  if (book?.isLocked && user?.lockModeEnabled && !unlockedPrivate) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[var(--docs-canvas)] p-6 text-center">
        <Lock className="h-8 w-8 text-[var(--primary)]" />
        <p className="serif-font text-lg font-bold">এই বইটি Private Lock-এ সুরক্ষিত</p>
        <button
          type="button"
          onClick={() => setShowPinModal(true)}
          className="rounded-xl bg-[var(--primary)] px-5 py-2 text-xs font-semibold text-[var(--surface)]"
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
    );
  }

  return (
    <DocsWritingStudio
      chapter={chapter}
      bookTitle={book?.title || 'AKHOR Book'}
      backHref={`/books/${params.bookId}`}
    />
  );
}
