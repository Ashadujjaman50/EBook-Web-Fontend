'use client';

import { useQuery } from '@tanstack/react-query';
import { FileEdit } from 'lucide-react';
import Link from 'next/link';
import { AppShell } from '@/components/layout/AppShell';
import { pullSyncData } from '@/lib/api/client';
import { useAkhorStore } from '@/store/useAkhorStore';

export default function StudioLauncherPage() {
  const user = useAkhorStore((s) => s.user);
  const { data, isLoading } = useQuery({
    queryKey: ['sync-pull'],
    queryFn: () => pullSyncData(0),
    enabled: Boolean(user),
  });

  const books = (data?.books || []).filter((b) => !b.isDeleted);
  const chapters = (data?.chapters || []).filter((c) => !c.isDeleted);

  return (
    <AppShell title="লেখা স্টুডিও (Google Docs Mode)">
      <p className="mb-5 text-sm text-[var(--text-muted)]">
        আপনার যেকোনো বইয়ের অধ্যায় বেছে নিন — পেইজ সাইজ, মার্জিন/প্যাডিং এবং Upload / URL / Copy-Paste
        ইমেজসহ পূর্ণাঙ্গ Google Docs স্টুডিও খুলে যাবে।
      </p>

      {isLoading ? (
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center text-sm text-[var(--text-muted)]">
          লোড হচ্ছে...
        </div>
      ) : (
        <div className="space-y-4">
          {books.map((book) => {
            const bookChapters = chapters
              .filter((c) => c.bookId === book.id)
              .sort((a, b) => a.chapterNumber - b.chapterNumber);
            return (
              <div
                key={book.id}
                className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow)]"
              >
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="serif-font text-lg font-bold">{book.title}</h3>
                  <Link
                    href={`/books/${book.id}`}
                    className="text-xs font-semibold text-[var(--primary)] hover:underline"
                  >
                    সব অধ্যায় দেখুন
                  </Link>
                </div>
                {bookChapters.length === 0 ? (
                  <p className="text-xs text-[var(--text-muted)]">কোনো অধ্যায় নেই।</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {bookChapters.map((ch) => (
                      <Link
                        key={ch.id}
                        href={`/editor/${book.id}/${ch.id}`}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--elevated)] px-3.5 py-2 text-xs font-semibold hover:border-[var(--primary)] hover:bg-[var(--soft-surface)]"
                      >
                        <FileEdit className="h-3.5 w-3.5 text-[var(--primary)]" />
                        <span>
                          {ch.chapterNumber}. {ch.title}
                        </span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </AppShell>
  );
}
