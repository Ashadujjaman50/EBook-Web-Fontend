'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowDown,
  ArrowUp,
  BookPlus,
  Check,
  Pencil,
  Plus,
  StickyNote,
  Trash2,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { AppShell } from '@/components/layout/AppShell';
import {
  pullSyncData,
  pushBook,
  pushChapter,
  pushWritingEntry,
} from '@/lib/api/client';
import { parseRichBlocks } from '@/lib/editor/richBlocks';
import { useAkhorStore } from '@/store/useAkhorStore';
import type { Book, Chapter, RichBlock, WritingEntry } from '@/types/akhor';

const NOTE_TYPES = [
  { key: 'SCENE', label: 'Scene Idea' },
  { key: 'PARAGRAPH', label: 'Paragraph' },
  { key: 'JOURNAL', label: 'Journal Note' },
  { key: 'POEM', label: 'Poem Snippet' },
] as const;

export default function SceneNotesPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const user = useAkhorStore((s) => s.user);

  const { data, isLoading } = useQuery({
    queryKey: ['sync-pull'],
    queryFn: () => pullSyncData(0),
    enabled: Boolean(user),
  });

  const notes = (data?.writingEntries || data?.entries || [])
    .filter((e) => !e.isDeleted)
    .sort((a, b) => a.sortOrder - b.sortOrder || b.updatedAt - a.updatedAt);

  const books = (data?.books || []).filter((b) => !b.isDeleted);
  const chapters = (data?.chapters || []).filter((c) => !c.isDeleted);

  // Create / Edit Note Modal
  const [editingNote, setEditingNote] = useState<WritingEntry | null>(null);
  const [showNoteModal, setShowNoteModal] = useState(false);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteBody, setNoteBody] = useState('');
  const [noteType, setNoteType] = useState<string>('SCENE');
  const [savingNote, setSavingNote] = useState(false);

  // Delete Confirm
  const [deletingNote, setDeletingNote] = useState<WritingEntry | null>(null);

  // Combine into Story Modal
  const [showCombineModal, setShowCombineModal] = useState(false);
  const [selectedNoteIds, setSelectedNoteIds] = useState<Set<string>>(new Set());
  const [combineMode, setCombineMode] = useState<'NEW_BOOK' | 'EXISTING_BOOK'>('NEW_BOOK');
  const [targetBookId, setTargetBookId] = useState<string>('');
  const [combineBookTitle, setCombineBookTitle] = useState('');
  const [combineChapterTitle, setCombineChapterTitle] = useState('Combined Story');
  const [combining, setCombining] = useState(false);

  function openNewNote() {
    setEditingNote(null);
    setNoteTitle('');
    setNoteBody('');
    setNoteType('SCENE');
    setShowNoteModal(true);
  }

  function openEditNote(note: WritingEntry) {
    setEditingNote(note);
    setNoteTitle(note.title);
    const blocks = parseRichBlocks(note.contentJson);
    setNoteBody(blocks.map((b) => b.text || '').join('\n\n'));
    setNoteType(note.entryType || 'SCENE');
    setShowNoteModal(true);
  }

  async function handleSaveNote(e: React.FormEvent) {
    e.preventDefault();
    if (!noteTitle.trim() && !noteBody.trim()) return;
    setSavingNote(true);
    try {
      const now = Date.now();
      const paragraphs = noteBody
        .split(/\n{2,}/)
        .map((t) => t.trim())
        .filter(Boolean);
      const blocks: RichBlock[] = (paragraphs.length > 0 ? paragraphs : [noteBody]).map(
        (txt, idx) => ({
          id: `blk_${now}_${idx}`,
          type: 'PARAGRAPH',
          text: txt,
          alignment: 'LEFT',
        }),
      );
      const wordCount = noteBody.trim() ? noteBody.trim().split(/\s+/).length : 0;

      const entry: WritingEntry = editingNote
        ? {
            ...editingNote,
            title: noteTitle.trim() || 'Untitled Note',
            contentJson: blocks,
            entryType: noteType,
            wordCount,
            version: editingNote.version + 1,
            updatedAt: now,
          }
        : {
            id: `note_${now}_${Math.random().toString(36).slice(2, 7)}`,
            title: noteTitle.trim() || 'Untitled Note',
            contentJson: blocks,
            entryType: noteType,
            sortOrder: notes.length,
            wordCount,
            version: 1,
            createdAt: now,
            updatedAt: now,
          };

      await pushWritingEntry(entry);
      await queryClient.invalidateQueries({ queryKey: ['sync-pull'] });
      setShowNoteModal(false);
    } finally {
      setSavingNote(false);
    }
  }

  async function handleMove(index: number, direction: -1 | 1) {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= notes.length) return;
    const a = notes[index];
    const b = notes[targetIndex];
    const now = Date.now();
    await Promise.all([
      pushWritingEntry({ ...a, sortOrder: targetIndex, version: a.version + 1, updatedAt: now }),
      pushWritingEntry({ ...b, sortOrder: index, version: b.version + 1, updatedAt: now }),
    ]);
    await queryClient.invalidateQueries({ queryKey: ['sync-pull'] });
  }

  function openCombineModal() {
    setSelectedNoteIds(new Set(notes.map((n) => n.id)));
    setCombineMode(books.length > 0 ? 'NEW_BOOK' : 'NEW_BOOK');
    if (books[0]) setTargetBookId(books[0].id);
    setCombineBookTitle('');
    setCombineChapterTitle('Combined Scene Notes');
    setShowCombineModal(true);
  }

  async function handleCombineSubmit(e: React.FormEvent) {
    e.preventDefault();
    const chosen = notes.filter((n) => selectedNoteIds.has(n.id));
    if (chosen.length === 0) return;
    setCombining(true);
    try {
      const now = Date.now();
      const mergedBlocks: RichBlock[] = [];
      for (const note of chosen) {
        if (note.title.trim()) {
          mergedBlocks.push({
            id: `hd_${now}_${note.id}`,
            type: 'HEADING',
            level: 2,
            text: note.title.trim(),
            alignment: 'LEFT',
          });
        }
        const blocks = parseRichBlocks(note.contentJson);
        mergedBlocks.push(...blocks);
      }

      const fullText = mergedBlocks.map((b) => b.text || '').join(' ').trim();
      const wordCount = fullText ? fullText.split(/\s+/).length : 0;
      const characterCount = fullText.length;

      let bookId = targetBookId;
      let nextChapterNum = 1;

      if (combineMode === 'NEW_BOOK' || !bookId) {
        bookId = `book_${now}_${Math.random().toString(36).slice(2, 7)}`;
        const newBook: Book = {
          id: bookId,
          title: combineBookTitle.trim() || 'Combined Story',
          subtitle: 'Compiled from Scene Notes',
          description: '',
          genre: 'LITERARY_FICTION',
          bookType: 'NOVEL',
          coverTemplate: 'CLASSIC_SPINE',
          coverColorHex: '#596B58|#FFFDF9',
          authorName: user?.authorDisplayName || user?.displayName || 'Me',
          status: 'IN_PROGRESS',
          lastReadProgress: 0,
          isLocked: false,
          version: 1,
          createdAt: now,
          updatedAt: now,
        };
        await pushBook(newBook);
      } else {
        const existingChapters = chapters.filter((c) => c.bookId === bookId);
        nextChapterNum =
          (existingChapters.reduce((m, c) => Math.max(m, c.chapterNumber), 0) || 0) + 1;
      }

      const chapterId = `ch_${now}_${Math.random().toString(36).slice(2, 7)}`;
      const newChapter: Chapter = {
        id: chapterId,
        bookId,
        title: combineChapterTitle.trim() || `অধ্যায় ${nextChapterNum}`,
        chapterNumber: nextChapterNum,
        contentJson: mergedBlocks,
        wordCount,
        characterCount,
        isRead: false,
        version: 1,
        createdAt: now,
        updatedAt: now,
      };
      await pushChapter(newChapter);
      await queryClient.invalidateQueries({ queryKey: ['sync-pull'] });
      setShowCombineModal(false);
      router.push(`/editor/${bookId}/${chapterId}`);
    } finally {
      setCombining(false);
    }
  }

  return (
    <AppShell title="Paragraph & Scene Notes">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="serif-font text-xl font-bold">Paragraph &amp; Scene Notes</h3>
          <p className="text-xs text-[var(--text-muted)]">
            ছোট ছোট দৃশ্য বা অনুচ্ছেদ আলাদা করে লিখে রাখুন, সাজান, অথবা একসাথে গল্পে রূপান্তর করুন।
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {notes.length > 0 && (
            <button
              type="button"
              onClick={openCombineModal}
              className="inline-flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-xs font-semibold hover:bg-[var(--soft-surface)]"
            >
              <BookPlus className="h-4 w-4 text-[var(--primary)]" />
              Combine into Story
            </button>
          )}
          <button
            type="button"
            onClick={openNewNote}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-[var(--surface)] hover:bg-[var(--primary-hover)]"
          >
            <Plus className="h-4 w-4" />
            New Scene Note
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center text-sm text-[var(--text-muted)]">
          লোড হচ্ছে...
        </div>
      ) : notes.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-10 text-center shadow-[var(--shadow)]">
          <StickyNote className="mx-auto h-9 w-9 text-[var(--text-muted)] opacity-70" />
          <h4 className="serif-font mt-3 text-lg font-bold">এখনো কোনো Scene Note নেই</h4>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            উপরের <strong>New Scene Note</strong> বাটনে ক্লিক করে আপনার প্রথম আইডিয়া লিখুন।
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {notes.map((note, idx) => {
            const preview = parseRichBlocks(note.contentJson)
              .map((b) => b.text || '')
              .join(' ')
              .trim();
            const typeLabel =
              NOTE_TYPES.find((t) => t.key === note.entryType)?.label || note.entryType;
            return (
              <div
                key={note.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm"
              >
                <div
                  onClick={() => openEditNote(note)}
                  className="min-w-[220px] flex-1 cursor-pointer"
                >
                  <h4 className="serif-font text-base font-bold">{note.title}</h4>
                  <p className="mt-1 line-clamp-2 text-xs text-[var(--text-muted)]">
                    {preview || 'খালি নোট...'}
                  </p>
                  <p className="mt-2 text-[11px] font-medium text-[var(--text-muted)]">
                    {typeLabel} • {note.wordCount} words •{' '}
                    {new Date(note.updatedAt).toLocaleDateString('bn-BD')}
                  </p>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => void handleMove(idx, -1)}
                    className="rounded-lg p-2 text-[var(--text-muted)] hover:bg-[var(--soft-surface)] disabled:opacity-30"
                    title="Move Up"
                  >
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === notes.length - 1}
                    onClick={() => void handleMove(idx, 1)}
                    className="rounded-lg p-2 text-[var(--text-muted)] hover:bg-[var(--soft-surface)] disabled:opacity-30"
                    title="Move Down"
                  >
                    <ArrowDown className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditNote(note)}
                    className="rounded-lg p-2 text-[var(--text-muted)] hover:bg-[var(--soft-surface)]"
                    title="Edit Note"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeletingNote(note)}
                    className="rounded-lg p-2 text-[var(--error)] hover:bg-[var(--error)]/10"
                    title="Delete Note"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Note Modal */}
      {showNoteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <form
            onSubmit={handleSaveNote}
            className="w-full max-w-lg rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-xl"
          >
            <h3 className="serif-font text-lg font-bold">
              {editingNote ? 'Scene Note এডিট করুন' : 'নতুন Scene Note'}
            </h3>
            <div className="mt-3 flex flex-wrap gap-2">
              {NOTE_TYPES.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setNoteType(t.key)}
                  className={`rounded-xl border px-3 py-1 text-xs font-semibold ${
                    noteType === t.key
                      ? 'border-[var(--primary)] bg-[var(--soft-surface)] text-[var(--primary)]'
                      : 'border-[var(--border)]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <input
              type="text"
              required
              value={noteTitle}
              onChange={(e) => setNoteTitle(e.target.value)}
              placeholder="নোটের শিরোনাম"
              className="mt-3 w-full rounded-xl border border-[var(--border)] bg-[var(--elevated)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--primary)]"
            />
            <textarea
              rows={7}
              required
              value={noteBody}
              onChange={(e) => setNoteBody(e.target.value)}
              placeholder="আপনার দৃশ্য বা অনুচ্ছেদ লিখুন..."
              className="serif-font mt-3 w-full rounded-xl border border-[var(--border)] bg-[var(--elevated)] px-3.5 py-2.5 text-sm leading-relaxed outline-none focus:border-[var(--primary)]"
            />
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNoteModal(false)}
                className="rounded-xl border border-[var(--border)] px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingNote}
                className="rounded-xl bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-[var(--surface)]"
              >
                {savingNote ? 'Saving...' : 'Save Note'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Note Confirmation */}
      {deletingNote && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-xl">
            <h3 className="serif-font text-lg font-bold text-[var(--error)]">
              নোট ডিলিট কনফার্মেশন
            </h3>
            <p className="mt-2 text-xs text-[var(--text-muted)]">
              আপনি কি নিশ্চিতভাবে <strong>{deletingNote.title}</strong> ডিলিট করতে চান?
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingNote(null)}
                className="rounded-xl border border-[var(--border)] px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const now = Date.now();
                  await pushWritingEntry({
                    ...deletingNote,
                    isDeleted: true,
                    deletedAt: now,
                    version: deletingNote.version + 1,
                    updatedAt: now,
                  } as WritingEntry & { deletedAt: number });
                  await queryClient.invalidateQueries({ queryKey: ['sync-pull'] });
                  setDeletingNote(null);
                }}
                className="rounded-xl bg-[var(--error)] px-4 py-2 text-xs font-semibold text-white"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Combine into Story Modal */}
      {showCombineModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleCombineSubmit}
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-2xl"
          >
            <h3 className="serif-font text-lg font-bold">Combine Notes into Story</h3>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              কোন কোন নোটগুলো একসাথে যুক্ত করবেন তা বেছে নিন:
            </p>

            <div className="mt-3 max-h-44 space-y-2 overflow-y-auto rounded-xl border border-[var(--border)] bg-[var(--elevated)] p-3">
              {notes.map((n) => {
                const checked = selectedNoteIds.has(n.id);
                return (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => {
                      const next = new Set(selectedNoteIds);
                      if (checked) next.delete(n.id);
                      else next.add(n.id);
                      setSelectedNoteIds(next);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-xs font-semibold hover:bg-[var(--soft-surface)]"
                  >
                    <span
                      className={`flex h-4 w-4 items-center justify-center rounded border ${
                        checked
                          ? 'border-[var(--primary)] bg-[var(--primary)] text-[var(--surface)]'
                          : 'border-[var(--border)]'
                      }`}
                    >
                      {checked && <Check className="h-3 w-3" />}
                    </span>
                    <span className="truncate">{n.title}</span>
                  </button>
                );
              })}
            </div>

            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setCombineMode('NEW_BOOK')}
                className={`flex-1 rounded-xl border px-3 py-2 text-xs font-semibold ${
                  combineMode === 'NEW_BOOK'
                    ? 'border-[var(--primary)] bg-[var(--soft-surface)] text-[var(--primary)]'
                    : 'border-[var(--border)]'
                }`}
              >
                New Book
              </button>
              {books.length > 0 && (
                <button
                  type="button"
                  onClick={() => setCombineMode('EXISTING_BOOK')}
                  className={`flex-1 rounded-xl border px-3 py-2 text-xs font-semibold ${
                    combineMode === 'EXISTING_BOOK'
                      ? 'border-[var(--primary)] bg-[var(--soft-surface)] text-[var(--primary)]'
                      : 'border-[var(--border)]'
                  }`}
                >
                  Existing Book
                </button>
              )}
            </div>

            {combineMode === 'NEW_BOOK' ? (
              <input
                type="text"
                required
                value={combineBookTitle}
                onChange={(e) => setCombineBookTitle(e.target.value)}
                placeholder="New Book Title"
                className="mt-3 w-full rounded-xl border border-[var(--border)] bg-[var(--elevated)] px-3.5 py-2.5 text-sm outline-none"
              />
            ) : (
              <select
                value={targetBookId}
                onChange={(e) => setTargetBookId(e.target.value)}
                className="mt-3 w-full rounded-xl border border-[var(--border)] bg-[var(--elevated)] px-3.5 py-2.5 text-sm outline-none"
              >
                {books.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.title}
                  </option>
                ))}
              </select>
            )}

            <input
              type="text"
              required
              value={combineChapterTitle}
              onChange={(e) => setCombineChapterTitle(e.target.value)}
              placeholder="Chapter Title"
              className="mt-3 w-full rounded-xl border border-[var(--border)] bg-[var(--elevated)] px-3.5 py-2.5 text-sm outline-none"
            />

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCombineModal(false)}
                className="rounded-xl border border-[var(--border)] px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={combining || selectedNoteIds.size === 0}
                className="rounded-xl bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-[var(--surface)] disabled:opacity-50"
              >
                {combining ? 'Combining...' : 'Combine & Open Studio'}
              </button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
