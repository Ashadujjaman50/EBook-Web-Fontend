'use client';

import Color from '@tiptap/extension-color';
import Highlight from '@tiptap/extension-highlight';
import Placeholder from '@tiptap/extension-placeholder';
import TextAlign from '@tiptap/extension-text-align';
import TextStyle from '@tiptap/extension-text-style';
import Underline from '@tiptap/extension-underline';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import {
  AkhorDividerExtension,
  AkhorFontSizeExtension,
  AkhorImageExtension,
  AkhorSpacingExtension,
} from '@/components/editor/AkhorExtensions';
import { DEFAULT_PLATES } from '@/lib/defaultPlates';
import { AKHOR_FONT_OPTIONS, resolveFontFamilyCss } from '@/lib/fonts';
import { useAkhorStore } from '@/store/useAkhorStore';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  ArrowLeft,
  ArrowUpDown,
  Bold,
  Check,
  ChevronDown,
  Cloud,
  FileSliders,
  Highlighter,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  Palette,
  Quote,
  Redo2,
  Strikethrough,
  Underline as UnderlineIcon,
  Undo2,
  Upload,
} from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  deleteMediaAsset,
  extractMediaAssetIdFromUrl,
  pushChapter,
  resolveMediaUrl,
  uploadMediaFile,
} from '@/lib/api/client';
import {
  countWordsAndChars,
  richBlocksToTipTapDoc,
  tipTapDocToRichBlocks,
} from '@/lib/editor/richBlocks';
import type { Chapter, SyncPullResponse } from '@/types/akhor';

type PageSizePreset = 'A4' | 'LETTER' | 'A5_BOOK' | 'PAGELESS';
type MarginPreset = 'NARROW' | 'NORMAL' | 'WIDE' | 'CUSTOM';
type PagePaperTheme = 'WHITE' | 'CREAM' | 'SEPIA' | 'NIGHT';

interface PageLayoutConfig {
  size: PageSizePreset;
  marginPreset: MarginPreset;
  paddingTop: number;
  paddingBottom: number;
  paddingLeft: number;
  paddingRight: number;
  paper: PagePaperTheme;
  zoom: number;
}

const PAGE_WIDTH_MAP: Record<PageSizePreset, string> = {
  A4: '794px',
  LETTER: '816px',
  A5_BOOK: '580px',
  PAGELESS: '1080px',
};

const PAPER_STYLE_MAP: Record<PagePaperTheme, { bg: string; fg: string; label: string }> = {
  WHITE: { bg: '#FFFFFF', fg: '#252B26', label: 'White' },
  CREAM: { bg: '#FAFAF6', fg: '#252B26', label: 'Warm Cream' },
  SEPIA: { bg: '#F4EBD6', fg: '#3B2E22', label: 'Sepia' },
  NIGHT: { bg: '#242E27', fg: '#D7E0D4', label: 'Night Ink' },
};

const TEXT_COLORS = ['#252B26', '#596B58', '#8B4513', '#1D4ED8', '#BA3C3C', '#6B21A8'];
const HIGHLIGHT_COLORS = ['transparent', '#FEF08A', '#DCE5D8', '#FDE68A', '#FECACA', '#DBEAFE'];

export function DocsWritingStudio({
  chapter,
  bookTitle,
  backHref,
}: {
  chapter: Chapter;
  bookTitle: string;
  backHref: string;
}) {
  const queryClient = useQueryClient();
  const preferences = useAkhorStore((s) => s.preferences);
  const webTheme = useAkhorStore((s) => s.theme);
  const [title, setTitle] = useState(chapter.title);
  const [editorFont, setEditorFont] = useState(preferences?.readingFont || 'NOTO_SERIF_BENGALI');
  const [saveState, setSaveState] = useState<'saved' | 'saving' | 'dirty' | 'error'>('saved');
  const [version, setVersion] = useState(chapter.version || 1);
  const [wordStats, setWordStats] = useState({
    words: chapter.wordCount || 0,
    chars: chapter.characterCount || 0,
  });

  // Google Docs Page Setup State
  const [layout, setLayout] = useState<PageLayoutConfig>(() => ({
    size: 'A4',
    marginPreset: 'NORMAL',
    paddingTop: 72,
    paddingBottom: 72,
    paddingLeft: 76,
    paddingRight: 76,
    paper: webTheme === 'dark' ? 'NIGHT' : 'WHITE',
    zoom: 100,
  }));
  const [showPageSetup, setShowPageSetup] = useState(false);
  const [showPageColorMenu, setShowPageColorMenu] = useState(false);
  const [showSpacingMenu, setShowSpacingMenu] = useState(false);

  // Google Docs Image Insert State (Upload, URL, Default Plates, Copy/Paste)
  const [showImageMenu, setShowImageMenu] = useState(false);
  const [showUrlModal, setShowUrlModal] = useState(false);
  const [showDefaultPlatesModal, setShowDefaultPlatesModal] = useState(false);
  const [replaceCallback, setReplaceCallback] = useState<
    ((attrs: Record<string, unknown>) => void) | null
  >(null);
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [imageCaptionInput, setImageCaptionInput] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);

  // Color pickers
  const [showColorMenu, setShowColorMenu] = useState<'text' | 'highlight' | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const titleRef = useRef(title);
  titleRef.current = title;
  const versionRef = useRef(version);
  versionRef.current = version;

  const initialDoc = useMemo(
    () => richBlocksToTipTapDoc(chapter.contentJson),
    [chapter.id], // re-init when switching chapters
  );

  const uploadAndInsertFile = useCallback(
    async (file: File | Blob, editorInstance: ReturnType<typeof useEditor>) => {
      if (!editorInstance) return;
      setUploadingImage(true);
      try {
        const asset = await uploadMediaFile(file, {
          bookId: chapter.bookId,
          chapterId: chapter.id,
        });
        const src = resolveMediaUrl(asset.publicUrl || asset.remoteUrl || '');
        if (asset.id) {
          queryClient.setQueryData<SyncPullResponse | undefined>(['sync-pull'], (prev) => {
            if (!prev) return prev;
            const exists = prev.imageAssets.some((a) => a.id === asset.id);
            return {
              ...prev,
              imageAssets: exists
                ? prev.imageAssets.map((a) => (a.id === asset.id ? asset : a))
                : [...prev.imageAssets, asset],
            };
          });
        }
        if (src) {
          if (replaceCallback) {
            replaceCallback({ src, alt: asset.fileName || 'Image' });
            setReplaceCallback(null);
          } else {
            editorInstance.chain().focus().setImage({ src, alt: asset.fileName || 'Image' }).run();
          }
        }
      } catch {
        // Fallback to local object URL preview if upload fails offline
        const localUrl = URL.createObjectURL(file);
        if (replaceCallback) {
          replaceCallback({ src: localUrl, alt: 'Pasted Image' });
          setReplaceCallback(null);
        } else {
          editorInstance.chain().focus().setImage({ src: localUrl, alt: 'Pasted Image' }).run();
        }
      } finally {
        setUploadingImage(false);
      }
    },
    [chapter.bookId, chapter.id, replaceCallback],
  );

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({ horizontalRule: false }),
      AkhorDividerExtension,
      AkhorSpacingExtension,
      AkhorFontSizeExtension,
      Underline,
      TextStyle,
      Color,
      Highlight.configure({ multicolor: true }),
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      AkhorImageExtension.configure({
        inline: false,
        allowBase64: true,
        onRequestReplaceImage: (updateAttrs) => {
          setReplaceCallback(() => updateAttrs);
          setShowDefaultPlatesModal(true);
        },
        onRemoveImage: (removedSrc) => {
          const cached = queryClient.getQueryData<SyncPullResponse>(['sync-pull']);
          const assetId = extractMediaAssetIdFromUrl(removedSrc, cached?.imageAssets);
          if (!assetId) return;

          // Safety check: do not delete from cloud if another book cover or other chapter still uses it
          const usedElsewhere =
            cached?.books?.some(
              (b) => !b.isDeleted && b.coverImageUri && resolveMediaUrl(b.coverImageUri) === removedSrc,
            ) ||
            cached?.chapters?.some((c) => {
              if (c.isDeleted || c.id === chapter.id) return false;
              const raw = typeof c.contentJson === 'string' ? c.contentJson : JSON.stringify(c.contentJson || []);
              return raw.includes(assetId) || raw.includes(removedSrc);
            });
          if (usedElsewhere) return;

          void (async () => {
            try {
              const res = await deleteMediaAsset(assetId);
              queryClient.setQueryData<SyncPullResponse | undefined>(['sync-pull'], (prev) =>
                prev
                  ? {
                      ...prev,
                      imageAssets: prev.imageAssets.map((a) =>
                        a.id === assetId ? res.asset : a,
                      ),
                    }
                  : prev,
              );
            } catch {
              // ignore if already deleted or external URL
            }
          })();
        },
      }),
      Placeholder.configure({
        placeholder: 'এখানে আপনার লেখা শুরু করুন... (Google Docs-এর মতো সরাসরি ছবি পেস্ট করতে পারেন)',
      }),
    ],
    content: initialDoc,
    editorProps: {
      handlePaste: (_view, event) => {
        const items = Array.from(event.clipboardData?.items || []);
        const imgItem = items.find((item) => item.type.startsWith('image/'));
        if (imgItem) {
          const file = imgItem.getAsFile();
          if (file) {
            event.preventDefault();
            void uploadAndInsertFile(file, editor);
            return true;
          }
        }
        return false;
      },
      handleDrop: (_view, event) => {
        const files = Array.from(event.dataTransfer?.files || []);
        const imgFile = files.find((f) => f.type.startsWith('image/'));
        if (imgFile) {
          event.preventDefault();
          void uploadAndInsertFile(imgFile, editor);
          return true;
        }
        return false;
      },
    },
    onUpdate: ({ editor: ed }) => {
      const blocks = tipTapDocToRichBlocks(ed.getJSON());
      const { wordCount, characterCount } = countWordsAndChars(blocks);
      setWordStats({ words: wordCount, chars: characterCount });
      setSaveState('dirty');

      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => {
        void persistChapter(blocks, wordCount, characterCount);
      }, 1500);
    },
  });

  const persistChapter = useCallback(
    async (
      blocksArg?: ReturnType<typeof tipTapDocToRichBlocks>,
      wordsArg?: number,
      charsArg?: number,
    ) => {
      if (!editor) return;
      const blocks = blocksArg || tipTapDocToRichBlocks(editor.getJSON());
      const counts =
        wordsArg !== undefined && charsArg !== undefined
          ? { wordCount: wordsArg, characterCount: charsArg }
          : countWordsAndChars(blocks);

      setSaveState('saving');
      try {
        const nextVersion = versionRef.current + 1;
        const savedChapter: Chapter = {
          ...chapter,
          title: titleRef.current.trim() || chapter.title,
          contentJson: blocks,
          wordCount: counts.wordCount,
          characterCount: counts.characterCount,
          version: nextVersion,
          updatedAt: Date.now(),
        };
        await pushChapter(savedChapter);
        setVersion(nextVersion);
        setSaveState('saved');
        queryClient.setQueryData<SyncPullResponse>(['sync-pull'], (prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            chapters: prev.chapters.map((c) => (c.id === savedChapter.id ? savedChapter : c)),
          };
        });
        void queryClient.invalidateQueries({ queryKey: ['sync-pull'] });
      } catch {
        setSaveState('error');
      }
    },
    [chapter, editor, queryClient],
  );

  useEffect(() => {
    if (!editor) return;
    if (chapter.version > versionRef.current && saveState === 'saved') {
      editor.commands.setContent(richBlocksToTipTapDoc(chapter.contentJson), false);
      setTitle(chapter.title);
      setVersion(chapter.version);
      setWordStats({ words: chapter.wordCount || 0, chars: chapter.characterCount || 0 });
    }
  }, [chapter.characterCount, chapter.contentJson, chapter.title, chapter.version, chapter.wordCount, editor, saveState]);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, []);

  function applyMarginPreset(preset: MarginPreset) {
    if (preset === 'NARROW') {
      setLayout((l) => ({
        ...l,
        marginPreset: preset,
        paddingTop: 40,
        paddingBottom: 40,
        paddingLeft: 40,
        paddingRight: 40,
      }));
    } else if (preset === 'NORMAL') {
      setLayout((l) => ({
        ...l,
        marginPreset: preset,
        paddingTop: 72,
        paddingBottom: 72,
        paddingLeft: 76,
        paddingRight: 76,
      }));
    } else if (preset === 'WIDE') {
      setLayout((l) => ({
        ...l,
        marginPreset: preset,
        paddingTop: 96,
        paddingBottom: 96,
        paddingLeft: 112,
        paddingRight: 112,
      }));
    }
  }

  const paperStyle = PAPER_STYLE_MAP[layout.paper];
  const currentBlockLabel = editor?.isActive('heading', { level: 1 })
    ? 'Heading 1'
    : editor?.isActive('heading', { level: 2 })
      ? 'Heading 2'
      : editor?.isActive('heading', { level: 3 })
        ? 'Heading 3'
        : 'Normal text';

  return (
    <div className="flex min-h-screen flex-col bg-[var(--docs-canvas)] text-[var(--text-main)]">
      {/* 1. Google Docs Top Document Bar */}
      <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--surface)] px-4 py-2.5">
        <div className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <Link
              href={backHref}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--text-main)] hover:bg-[var(--soft-surface)]"
              title="ফিরে যান"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div className="min-w-0 flex-1">
              <input
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setSaveState('dirty');
                }}
                onBlur={() => void persistChapter()}
                className="serif-font w-full truncate rounded-md border border-transparent bg-transparent px-1.5 py-0.5 text-lg font-bold outline-none hover:border-[var(--border)] focus:border-[var(--primary)]"
                placeholder="চ্যাপ্টারের শিরোনাম"
              />
              <div className="flex items-center gap-2 px-1.5 text-xs text-[var(--text-muted)]">
                <span className="truncate">{bookTitle}</span>
                <span>•</span>
                <span>{wordStats.words} words</span>
                <span>•</span>
                <span>{wordStats.chars} chars</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${
                saveState === 'saved'
                  ? 'bg-[var(--soft-surface)] text-[var(--primary)]'
                  : saveState === 'error'
                    ? 'bg-[var(--error)]/15 text-[var(--error)]'
                    : 'bg-[var(--elevated)] text-[var(--text-muted)]'
              }`}
            >
              <Cloud className="h-3.5 w-3.5" />
              {saveState === 'saved'
                ? 'Saved to Cloud'
                : saveState === 'saving'
                  ? 'Saving...'
                  : saveState === 'error'
                    ? 'Save Failed'
                    : 'Unsaved changes'}
            </span>

            <button
              type="button"
              onClick={() => void persistChapter()}
              className="rounded-lg bg-[var(--primary)] px-3.5 py-1.5 text-xs font-semibold text-[var(--surface)] hover:bg-[var(--primary-hover)]"
            >
              Save
            </button>
          </div>
        </div>

        {/* 2. Sticky Google Docs Formatting Toolbar (Single Line on Desktop) */}
        <div className="mx-auto mt-2 flex max-w-[1400px] flex-wrap items-center gap-0.5 rounded-xl border border-[var(--border)] bg-[var(--elevated)] px-2 py-1.5 lg:flex-nowrap">
          <ToolbarBtn
            title="Undo"
            onClick={() => editor?.chain().focus().undo().run()}
            disabled={!editor?.can().undo()}
          >
            <Undo2 className="h-4 w-4" />
          </ToolbarBtn>
          <ToolbarBtn
            title="Redo"
            onClick={() => editor?.chain().focus().redo().run()}
            disabled={!editor?.can().redo()}
          >
            <Redo2 className="h-4 w-4" />
          </ToolbarBtn>

          <ToolbarDivider />

          {/* Heading / Text Style Dropdown */}
          <select
            aria-label="Text style"
            value={currentBlockLabel}
            onChange={(e) => {
              const val = e.target.value;
              if (val === 'Normal text') editor?.chain().focus().setParagraph().run();
              if (val === 'Heading 1') editor?.chain().focus().toggleHeading({ level: 1 }).run();
              if (val === 'Heading 2') editor?.chain().focus().toggleHeading({ level: 2 }).run();
              if (val === 'Heading 3') editor?.chain().focus().toggleHeading({ level: 3 }).run();
            }}
            className="h-8 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 text-xs font-medium outline-none"
          >
            <option value="Normal text">Normal text</option>
            <option value="Heading 1">Heading 1</option>
            <option value="Heading 2">Heading 2</option>
            <option value="Heading 3">Heading 3</option>
          </select>

          <select
            aria-label="Editor Font"
            value={editorFont}
            onChange={(e) => setEditorFont(e.target.value)}
            className="h-8 max-w-[132px] shrink-0 rounded-md border border-[var(--border)] bg-[var(--surface)] px-1.5 text-xs font-medium outline-none"
          >
            {AKHOR_FONT_OPTIONS.map((font) => (
              <option key={font.key} value={font.key}>
                {font.label}
              </option>
            ))}
          </select>

          {/* Google Docs Font Size Control (- | size | +) */}
          {(() => {
            const rawFs = String(editor?.getAttributes('textStyle')?.fontSize || '');
            const parsedFs = Number.parseInt(rawFs.replace('px', ''), 10);
            const activeSize = Number.isFinite(parsedFs) ? parsedFs : 17;
            const applyFontSize = (nextPx: number) => {
              const clamped = Math.max(10, Math.min(72, nextPx));
              editor?.chain().focus().setMark('textStyle', { fontSize: `${clamped}px` }).run();
            };
            return (
              <div className="flex h-8 shrink-0 items-center overflow-hidden rounded-md border border-[var(--border)] bg-[var(--surface)]">
                <button
                  type="button"
                  title="Decrease font size"
                  onClick={() => applyFontSize(activeSize - 1)}
                  className="flex h-full w-6 items-center justify-center text-xs font-bold hover:bg-[var(--soft-surface)]"
                >
                  −
                </button>
                <select
                  aria-label="Font size"
                  value={activeSize}
                  onChange={(e) => applyFontSize(Number(e.target.value))}
                  className="h-full border-x border-[var(--border)] bg-[var(--surface)] px-1 text-center text-xs font-semibold outline-none"
                >
                  {[10, 11, 12, 14, 15, 16, 17, 18, 20, 22, 24, 28, 32, 36, 48].map((sz) => (
                    <option key={sz} value={sz}>
                      {sz}
                    </option>
                  ))}
                  {![10, 11, 12, 14, 15, 16, 17, 18, 20, 22, 24, 28, 32, 36, 48].includes(activeSize) && (
                    <option value={activeSize}>{activeSize}</option>
                  )}
                </select>
                <button
                  type="button"
                  title="Increase font size"
                  onClick={() => applyFontSize(activeSize + 1)}
                  className="flex h-full w-6 items-center justify-center text-xs font-bold hover:bg-[var(--soft-surface)]"
                >
                  +
                </button>
              </div>
            );
          })()}

          <ToolbarDivider />

          <ToolbarBtn
            title="Bold"
            active={editor?.isActive('bold')}
            onClick={() => editor?.chain().focus().toggleBold().run()}
          >
            <Bold className="h-4 w-4" />
          </ToolbarBtn>
          <ToolbarBtn
            title="Italic"
            active={editor?.isActive('italic')}
            onClick={() => editor?.chain().focus().toggleItalic().run()}
          >
            <Italic className="h-4 w-4" />
          </ToolbarBtn>
          <ToolbarBtn
            title="Underline"
            active={editor?.isActive('underline')}
            onClick={() => editor?.chain().focus().toggleUnderline().run()}
          >
            <UnderlineIcon className="h-4 w-4" />
          </ToolbarBtn>
          <ToolbarBtn
            title="Strikethrough"
            active={editor?.isActive('strike')}
            onClick={() => editor?.chain().focus().toggleStrike().run()}
          >
            <Strikethrough className="h-4 w-4" />
          </ToolbarBtn>

          {/* Text Color */}
          <div className="relative">
            <ToolbarBtn
              title="Text Color"
              active={showColorMenu === 'text'}
              onClick={() => setShowColorMenu(showColorMenu === 'text' ? null : 'text')}
            >
              <Palette className="h-4 w-4" />
            </ToolbarBtn>
            {showColorMenu === 'text' && (
              <div className="absolute left-0 top-9 z-50 flex gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2 shadow-lg">
                {TEXT_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => {
                      editor?.chain().focus().setColor(hex).run();
                      setShowColorMenu(null);
                    }}
                    className="h-6 w-6 rounded-full border border-[var(--border)]"
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Highlight Color */}
          <div className="relative">
            <ToolbarBtn
              title="Highlight"
              active={showColorMenu === 'highlight'}
              onClick={() => setShowColorMenu(showColorMenu === 'highlight' ? null : 'highlight')}
            >
              <Highlighter className="h-4 w-4" />
            </ToolbarBtn>
            {showColorMenu === 'highlight' && (
              <div className="absolute left-0 top-9 z-50 flex gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2 shadow-lg">
                {HIGHLIGHT_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => {
                      if (hex === 'transparent') {
                        editor?.chain().focus().unsetHighlight().run();
                      } else {
                        editor?.chain().focus().toggleHighlight({ color: hex }).run();
                      }
                      setShowColorMenu(null);
                    }}
                    className="h-6 w-6 rounded-full border border-[var(--border)]"
                    style={{ backgroundColor: hex === 'transparent' ? '#FFFFFF' : hex }}
                    title={hex === 'transparent' ? 'None' : hex}
                  />
                ))}
              </div>
            )}
          </div>

          <ToolbarDivider />

          <ToolbarBtn
            title="Align Left"
            active={editor?.isActive({ textAlign: 'left' })}
            onClick={() => editor?.chain().focus().setTextAlign('left').run()}
          >
            <AlignLeft className="h-4 w-4" />
          </ToolbarBtn>
          <ToolbarBtn
            title="Align Center"
            active={editor?.isActive({ textAlign: 'center' })}
            onClick={() => editor?.chain().focus().setTextAlign('center').run()}
          >
            <AlignCenter className="h-4 w-4" />
          </ToolbarBtn>
          <ToolbarBtn
            title="Align Right"
            active={editor?.isActive({ textAlign: 'right' })}
            onClick={() => editor?.chain().focus().setTextAlign('right').run()}
          >
            <AlignRight className="h-4 w-4" />
          </ToolbarBtn>
          <ToolbarBtn
            title="Justify"
            active={editor?.isActive({ textAlign: 'justify' })}
            onClick={() => editor?.chain().focus().setTextAlign('justify').run()}
          >
            <AlignJustify className="h-4 w-4" />
          </ToolbarBtn>

          {/* Google Docs Line & Paragraph Spacing Menu (Per-Selected Block) */}
          <div className="relative">
            <ToolbarBtn
              title="Line & Paragraph Spacing"
              active={showSpacingMenu}
              onClick={() => setShowSpacingMenu((v) => !v)}
            >
              <ArrowUpDown className="h-4 w-4" />
            </ToolbarBtn>
            {showSpacingMenu && (() => {
              const activeNodeType = editor?.isActive('heading') ? 'heading' : 'paragraph';
              const attrs = editor?.getAttributes(activeNodeType) || {};
              const currentLh = String(attrs.lineHeight || '1.75');
              const hasBefore = Boolean(attrs.spaceBefore && attrs.spaceBefore !== '0em' && attrs.spaceBefore !== '0px');
              const hasAfter = attrs.spaceAfter !== '0em' && attrs.spaceAfter !== '0px';
              const applyAttr = (patch: Record<string, string | null>) => {
                if (!editor) return;
                editor
                  .chain()
                  .focus()
                  .updateAttributes('paragraph', patch)
                  .updateAttributes('heading', patch)
                  .run();
                setShowSpacingMenu(false);
              };
              return (
                <div className="absolute left-0 top-9 z-50 w-56 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1.5 text-xs shadow-xl">
                  {(
                    [
                      ['1.15', 'Single (1.15)'],
                      ['1.5', '1.5'],
                      ['1.75', 'Default (1.75)'],
                      ['2', 'Double (2.0)'],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => applyAttr({ lineHeight: val })}
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 font-medium hover:bg-[var(--soft-surface)]"
                    >
                      <span>{label}</span>
                      {currentLh === val && <Check className="h-3.5 w-3.5 text-[var(--primary)]" />}
                    </button>
                  ))}
                  <div className="my-1 border-t border-[var(--border)]" />
                  <button
                    type="button"
                    onClick={() => applyAttr({ spaceBefore: hasBefore ? '0em' : '0.85em' })}
                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 font-medium hover:bg-[var(--soft-surface)]"
                  >
                    <span>
                      {hasBefore ? 'Remove space before paragraph' : 'Add space before paragraph'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => applyAttr({ spaceAfter: hasAfter ? '0em' : '0.85em' })}
                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 font-medium hover:bg-[var(--soft-surface)]"
                  >
                    <span>
                      {hasAfter ? 'Remove space after paragraph' : 'Add space after paragraph'}
                    </span>
                  </button>
                </div>
              );
            })()}
          </div>

          <ToolbarDivider />

          <ToolbarBtn
            title="Bullet List"
            active={editor?.isActive('bulletList')}
            onClick={() => editor?.chain().focus().toggleBulletList().run()}
          >
            <List className="h-4 w-4" />
          </ToolbarBtn>
          <ToolbarBtn
            title="Numbered List"
            active={editor?.isActive('orderedList')}
            onClick={() => editor?.chain().focus().toggleOrderedList().run()}
          >
            <ListOrdered className="h-4 w-4" />
          </ToolbarBtn>
          <ToolbarBtn
            title="Quote"
            active={editor?.isActive('blockquote')}
            onClick={() => editor?.chain().focus().toggleBlockquote().run()}
          >
            <Quote className="h-4 w-4" />
          </ToolbarBtn>
          <ToolbarBtn
            title="Divider"
            onClick={() => editor?.chain().focus().setHorizontalRule().run()}
          >
            <Minus className="h-4 w-4" />
          </ToolbarBtn>

          <ToolbarDivider />

          {/* Google Docs Insert Image Dropdown (Icon + Arrow) */}
          <div className="relative shrink-0">
            <button
              type="button"
              title={uploadingImage ? 'Uploading...' : 'Insert Image'}
              onClick={() => setShowImageMenu((v) => !v)}
              className="inline-flex h-8 items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 text-xs font-medium hover:bg-[var(--soft-surface)]"
            >
              <ImagePlus className={`h-4 w-4 text-[var(--primary)] ${uploadingImage ? 'animate-pulse' : ''}`} />
              <ChevronDown className="h-3.5 w-3.5" />
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file && editor) {
                  void uploadAndInsertFile(file, editor);
                }
                e.target.value = '';
              }}
            />

            {showImageMenu && (
              <div className="absolute left-0 top-9 z-50 w-60 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1.5 shadow-lg">
                <button
                  type="button"
                  onClick={() => {
                    setShowImageMenu(false);
                    fileInputRef.current?.click();
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium hover:bg-[var(--soft-surface)]"
                >
                  <Upload className="h-4 w-4 text-[var(--primary)]" />
                  <span>Upload from computer</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowImageMenu(false);
                    setReplaceCallback(null);
                    setShowUrlModal(true);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium hover:bg-[var(--soft-surface)]"
                >
                  <Link2 className="h-4 w-4 text-[var(--primary)]" />
                  <span>By URL</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowImageMenu(false);
                    setReplaceCallback(null);
                    setShowDefaultPlatesModal(true);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium hover:bg-[var(--soft-surface)]"
                >
                  <ImagePlus className="h-4 w-4 text-[var(--primary)]" />
                  <span>Default Scenes (8)</span>
                </button>
                <div className="mt-1 border-t border-[var(--border)] px-3 py-2 text-[11px] text-[var(--text-muted)]">
                  টিপস: যেকোনো ছবি কপি করে সরাসরি এডিটরে <strong>Ctrl+V</strong> (Paste) বা
                  Drag &amp; Drop করতে পারেন।
                </div>
              </div>
            )}
          </div>

          {/* Page Color Toolbar Button */}
          <div className="relative ml-auto shrink-0">
            <button
              type="button"
              onClick={() => setShowPageColorMenu((v) => !v)}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 text-xs font-medium hover:bg-[var(--soft-surface)]"
              title="Page Color"
            >
              <span
                className="h-3.5 w-3.5 rounded-full border border-[var(--border)]"
                style={{ backgroundColor: paperStyle.bg }}
              />
              <span className="hidden sm:inline">{paperStyle.label}</span>
              <ChevronDown className="h-3.5 w-3.5" />
            </button>
            {showPageColorMenu && (
              <div className="absolute right-0 top-9 z-50 w-44 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1.5 shadow-lg">
                {(Object.keys(PAPER_STYLE_MAP) as PagePaperTheme[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setLayout((l) => ({ ...l, paper: key }));
                      setShowPageColorMenu(false);
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-xs font-medium hover:bg-[var(--soft-surface)]"
                  >
                    <span className="flex items-center gap-2">
                      <span
                        className="h-3.5 w-3.5 rounded-full border border-[var(--border)]"
                        style={{ backgroundColor: PAPER_STYLE_MAP[key].bg }}
                      />
                      <span>{PAPER_STYLE_MAP[key].label}</span>
                    </span>
                    {layout.paper === key && <Check className="h-3.5 w-3.5 text-[var(--primary)]" />}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Google Docs Page Setup Button */}
          <button
            type="button"
            onClick={() => setShowPageSetup((v) => !v)}
            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 text-xs font-medium hover:bg-[var(--soft-surface)]"
            title="Page Setup"
          >
            <FileSliders className="h-4 w-4 text-[var(--primary)]" />
            <span>{layout.size}</span>
          </button>

          {/* Zoom selector */}
          <select
            aria-label="Zoom"
            value={layout.zoom}
            onChange={(e) => setLayout((l) => ({ ...l, zoom: Number(e.target.value) }))}
            className="h-8 shrink-0 rounded-md border border-[var(--border)] bg-[var(--surface)] px-1.5 text-xs font-medium outline-none"
          >
            <option value={75}>75%</option>
            <option value={90}>90%</option>
            <option value={100}>100%</option>
            <option value={125}>125%</option>
          </select>
        </div>
      </header>

      {/* 3. Subtle Google Docs Horizontal Ruler */}
      <div className="hidden justify-center border-b border-[var(--border)] bg-[var(--surface)]/75 py-1 md:flex">
        <div
          className="flex items-center justify-between border-x border-[var(--border)] px-2 text-[10px] text-[var(--text-muted)]"
          style={{ width: PAGE_WIDTH_MAP[layout.size] }}
        >
          <span>Margin L: {layout.paddingLeft}px</span>
          <span>
            {layout.size} • {layout.marginPreset}
          </span>
          <span>Margin R: {layout.paddingRight}px</span>
        </div>
      </div>

      {/* 4. Centered Google Docs Paper Sheet */}
      <div className="flex-1 overflow-auto px-3 py-6 md:px-8 md:py-10">
        <div
          className="mx-auto origin-top transition-all duration-150"
          style={{
            width: `min(100%, ${PAGE_WIDTH_MAP[layout.size]})`,
            transform: `scale(${layout.zoom / 100})`,
          }}
        >
          <div
            className="akhor-docs-editor min-h-[920px] rounded-sm border border-[var(--border)] shadow-[0_2px_16px_rgba(0,0,0,0.08)]"
            style={{
              backgroundColor: paperStyle.bg,
              color: paperStyle.fg,
              fontFamily: resolveFontFamilyCss(editorFont),
              paddingTop: `${layout.paddingTop}px`,
              paddingBottom: `${layout.paddingBottom}px`,
              paddingLeft: `${layout.paddingLeft}px`,
              paddingRight: `${layout.paddingRight}px`,
            }}
          >
            <EditorContent editor={editor} />
          </div>
        </div>
      </div>

      {/* Insert Image By URL Modal */}
      {showUrlModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-xl">
            <h3 className="serif-font text-lg font-bold">Insert Image by URL</h3>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              যেকোনো ইমেজ লিংক পেস্ট করুন, নিচে প্রিভিউ দেখে ইনসার্ট করুন।
            </p>
            <input
              type="url"
              value={imageUrlInput}
              onChange={(e) => setImageUrlInput(e.target.value)}
              placeholder="https://example.com/photo.jpg"
              className="mt-4 w-full rounded-xl border border-[var(--border)] bg-[var(--elevated)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--primary)]"
            />
            <input
              type="text"
              value={imageCaptionInput}
              onChange={(e) => setImageCaptionInput(e.target.value)}
              placeholder="Caption (optional)"
              className="mt-2.5 w-full rounded-xl border border-[var(--border)] bg-[var(--elevated)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--primary)]"
            />
            {imageUrlInput.trim() && (
              <img
                src={imageUrlInput.trim()}
                alt="Preview"
                className="mt-3 max-h-40 w-full rounded-xl border border-[var(--border)] object-contain"
              />
            )}
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setReplaceCallback(null);
                  setShowUrlModal(false);
                }}
                className="rounded-xl border border-[var(--border)] px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!imageUrlInput.trim()}
                onClick={() => {
                  const src = imageUrlInput.trim();
                  const caption = imageCaptionInput.trim();
                  if (replaceCallback) {
                    replaceCallback({ src, alt: caption || 'Image', title: caption });
                  } else {
                    editor
                      ?.chain()
                      .focus()
                      .setImage({
                        src,
                        alt: caption || 'Image',
                        title: caption,
                      })
                      .run();
                  }
                  setReplaceCallback(null);
                  setImageUrlInput('');
                  setImageCaptionInput('');
                  setShowUrlModal(false);
                }}
                className="rounded-xl bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-[var(--surface)] disabled:opacity-50"
              >
                {replaceCallback ? 'Replace Image' : 'Insert Image'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile App Default Scenes (8 Plates) + Replace Picker Modal */}
      {showDefaultPlatesModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-2xl rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-xl">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="serif-font text-lg font-bold">
                  {replaceCallback ? 'Replace Image' : 'Default Scenes (Mobile App Gallery)'}
                </h3>
                <p className="text-xs text-[var(--text-muted)]">
                  মোবাইল অ্যাপের ডিফল্ট ৮টি সিন থেকে বেছে নিন, অথবা নতুন ছবি আপলোড/URL দিন।
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowDefaultPlatesModal(false);
                    fileInputRef.current?.click();
                  }}
                  className="rounded-xl border border-[var(--border)] px-3 py-1.5 text-xs font-semibold hover:bg-[var(--soft-surface)]"
                >
                  Upload File
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowDefaultPlatesModal(false);
                    setShowUrlModal(true);
                  }}
                  className="rounded-xl border border-[var(--border)] px-3 py-1.5 text-xs font-semibold hover:bg-[var(--soft-surface)]"
                >
                  By URL
                </button>
              </div>
            </div>

            <div className="mt-4 grid max-h-[380px] grid-cols-2 gap-3 overflow-y-auto sm:grid-cols-4">
              {DEFAULT_PLATES.map((plate) => (
                <button
                  key={plate.id}
                  type="button"
                  onClick={() => {
                    if (replaceCallback) {
                      replaceCallback({ src: plate.url, alt: plate.label, title: plate.label });
                    } else {
                      editor
                        ?.chain()
                        .focus()
                        .setImage({ src: plate.url, alt: plate.label, title: plate.label })
                        .run();
                    }
                    setReplaceCallback(null);
                    setShowDefaultPlatesModal(false);
                  }}
                  className="group overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--elevated)] text-left transition hover:border-[var(--primary)]"
                >
                  <img
                    src={plate.url}
                    alt={plate.label}
                    className="h-24 w-full object-cover transition group-hover:scale-105"
                  />
                  <div className="px-2.5 py-1.5 text-xs font-semibold">{plate.label}</div>
                </button>
              ))}
            </div>

            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setReplaceCallback(null);
                  setShowDefaultPlatesModal(false);
                }}
                className="rounded-xl border border-[var(--border)] px-4 py-2 text-xs font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Google Docs Page Setup Modal */}
      {showPageSetup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-xl">
            <h3 className="serif-font text-lg font-bold">Page Setup (Google Docs Style)</h3>

            <div className="mt-4 space-y-4 text-sm">
              <div>
                <label className="text-xs font-semibold text-[var(--text-muted)]">Paper Size</label>
                <div className="mt-1.5 grid grid-cols-4 gap-2">
                  {(['A4', 'LETTER', 'A5_BOOK', 'PAGELESS'] as PageSizePreset[]).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setLayout((l) => ({ ...l, size: sz }))}
                      className={`rounded-xl border px-2 py-2 text-xs font-semibold ${
                        layout.size === sz
                          ? 'border-[var(--primary)] bg-[var(--soft-surface)] text-[var(--primary)]'
                          : 'border-[var(--border)]'
                      }`}
                    >
                      {sz.replace('_', ' ')}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-[var(--text-muted)]">
                  Margins / Padding Presets
                </label>
                <div className="mt-1.5 grid grid-cols-3 gap-2">
                  {(['NARROW', 'NORMAL', 'WIDE'] as MarginPreset[]).map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => applyMarginPreset(preset)}
                      className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                        layout.marginPreset === preset
                          ? 'border-[var(--primary)] bg-[var(--soft-surface)] text-[var(--primary)]'
                          : 'border-[var(--border)]'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <MarginInput
                  label="Top Padding (px)"
                  value={layout.paddingTop}
                  onChange={(v) =>
                    setLayout((l) => ({ ...l, marginPreset: 'CUSTOM', paddingTop: v }))
                  }
                />
                <MarginInput
                  label="Bottom Padding (px)"
                  value={layout.paddingBottom}
                  onChange={(v) =>
                    setLayout((l) => ({ ...l, marginPreset: 'CUSTOM', paddingBottom: v }))
                  }
                />
                <MarginInput
                  label="Left Margin (px)"
                  value={layout.paddingLeft}
                  onChange={(v) =>
                    setLayout((l) => ({ ...l, marginPreset: 'CUSTOM', paddingLeft: v }))
                  }
                />
                <MarginInput
                  label="Right Margin (px)"
                  value={layout.paddingRight}
                  onChange={(v) =>
                    setLayout((l) => ({ ...l, marginPreset: 'CUSTOM', paddingRight: v }))
                  }
                />
              </div>
            </div>

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setShowPageSetup(false)}
                className="rounded-xl bg-[var(--primary)] px-5 py-2 text-xs font-semibold text-[var(--surface)]"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ToolbarBtn({
  title,
  active,
  disabled,
  onClick,
  children,
}: {
  title: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={title}
      disabled={disabled}
      onClick={onClick}
      className={`flex h-8 w-8 items-center justify-center rounded-md transition ${
        active
          ? 'bg-[var(--soft-surface)] text-[var(--primary)]'
          : 'text-[var(--text-main)] hover:bg-[var(--soft-surface)]/60'
      } disabled:opacity-40`}
    >
      {children}
    </button>
  );
}

function ToolbarDivider() {
  return <div className="mx-1 h-5 w-px bg-[var(--border)]" />;
}

function MarginInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (val: number) => void;
}) {
  return (
    <div>
      <label className="text-xs text-[var(--text-muted)]">
        {label}: <strong>{value}px</strong>
      </label>
      <input
        type="range"
        min={20}
        max={140}
        step={4}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-1 w-full accent-[var(--primary)]"
      />
    </div>
  );
}
