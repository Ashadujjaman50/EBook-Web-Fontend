'use client';

import HorizontalRule from '@tiptap/extension-horizontal-rule';
import Image, { type ImageOptions } from '@tiptap/extension-image';
import { Extension, NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from '@tiptap/react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Image as ImageIcon,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { BlockAlignment, ImageSize } from '@/types/akhor';

type WrapMode = 'BREAK' | 'WRAP_LEFT' | 'WRAP_RIGHT' | 'INLINE';

function AkhorImageNodeView({ node, updateAttributes, deleteNode, selected, extension }: NodeViewProps) {
  const src = String(node.attrs.src || '');
  const caption = String(node.attrs.title || node.attrs.alt || '');
  const size = (node.attrs.size as ImageSize) || 'FULL';
  const alignment = (node.attrs.alignment as BlockAlignment) || 'CENTER';
  const wrapMode = (node.attrs.wrapMode as WrapMode) || 'BREAK';
  const customWidthPx = node.attrs.customWidthPx ? Number(node.attrs.customWidthPx) : null;

  const [menuOpen, setMenuOpen] = useState(false);
  const prevSelectedRef = useRef(selected);
  const [editingCaption, setEditingCaption] = useState(false);
  const [captionDraft, setCaptionDraft] = useState(caption);
  const imageBoxRef = useRef<HTMLDivElement | null>(null);
  const captionBoxRef = useRef<HTMLDivElement | null>(null);
  const toolbarRef = useRef<HTMLDivElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    if (selected && !prevSelectedRef.current) {
      setMenuOpen(true);
    } else if (!selected) {
      setMenuOpen(false);
      setEditingCaption(false);
    }
    prevSelectedRef.current = selected;
  }, [selected]);

  useEffect(() => {
    if (!menuOpen && !editingCaption) return;
    function handleOutsideMouseDown(ev: MouseEvent) {
      const target = ev.target as Node;
      const insideImage = imageBoxRef.current?.contains(target) ?? false;
      const insideCaption = captionBoxRef.current?.contains(target) ?? false;
      const insideToolbar = toolbarRef.current?.contains(target) ?? false;
      if (!insideImage && !insideCaption && !insideToolbar) {
        setMenuOpen(false);
        setEditingCaption(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideMouseDown, true);
    return () => document.removeEventListener('mousedown', handleOutsideMouseDown, true);
  }, [editingCaption, menuOpen]);

  const isSelectedUi = menuOpen;

  const isFloated = wrapMode === 'WRAP_LEFT' || wrapMode === 'WRAP_RIGHT';

  const containerWidthStyle = isFloated
    ? customWidthPx
      ? `${customWidthPx}px`
      : size === 'SMALL'
        ? '32%'
        : size === 'MEDIUM'
          ? '48%'
          : '62%'
    : undefined;

  const innerWidthStyle = isFloated
    ? '100%'
    : customWidthPx
      ? `${customWidthPx}px`
      : size === 'SMALL'
        ? '42%'
        : size === 'MEDIUM'
          ? '70%'
          : '100%';

  const wrapperClass =
    wrapMode === 'WRAP_LEFT'
      ? 'akhor-image-node float-left mr-5 mb-2 max-w-[75%]'
      : wrapMode === 'WRAP_RIGHT'
        ? 'akhor-image-node float-right ml-5 mb-2 max-w-[75%]'
        : wrapMode === 'INLINE'
          ? 'akhor-image-node inline-block align-middle mx-1'
          : 'akhor-image-node akhor-image-break my-2 flex flex-col w-full leading-none';

  const alignItemsClass =
    alignment === 'LEFT'
      ? 'items-start text-left'
      : alignment === 'RIGHT'
        ? 'items-end text-right'
        : 'items-center text-center';

  const toolbarPosClass =
    wrapMode === 'WRAP_LEFT'
      ? 'left-0'
      : wrapMode === 'WRAP_RIGHT'
        ? 'right-0'
        : 'left-1/2 -translate-x-1/2';

  function startResize(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startWidth = imgRef.current?.getBoundingClientRect().width || 320;
    const direction = wrapMode === 'WRAP_RIGHT' ? -1 : 1;

    function onMove(ev: MouseEvent) {
      const delta = (ev.clientX - startX) * direction;
      const nextWidth = Math.max(140, Math.min(920, Math.round(startWidth + delta)));
      updateAttributes({ customWidthPx: nextWidth });
    }
    function onUp() {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    }
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  }

  function openCaptionEdit() {
    setCaptionDraft(caption === 'Story image' || caption === 'Image' ? '' : caption);
    setEditingCaption(true);
  }

  function commitCaptionEdit() {
    const clean = captionDraft.trim();
    updateAttributes({ title: clean, alt: clean || 'Story image' });
    setEditingCaption(false);
  }

  return (
    <NodeViewWrapper
      className={`relative ${wrapperClass} ${wrapMode === 'BREAK' ? alignItemsClass : ''}`}
      style={containerWidthStyle ? { width: containerWidthStyle } : undefined}
    >
      <div
        className={`relative flex w-full flex-col ${wrapMode === 'BREAK' ? alignItemsClass : ''}`}
      >
      <div
        ref={imageBoxRef}
        onClick={() => setMenuOpen(true)}
        className={`group relative inline-block max-w-full rounded-lg leading-none transition ${
          isSelectedUi ? 'ring-2 ring-[#1A73E8]' : 'hover:ring-1 hover:ring-[var(--border)]'
        }`}
        style={{ width: innerWidthStyle }}
      >
        <img
          ref={imgRef}
          src={src}
          alt={caption || 'Story image'}
          className="block h-auto w-full rounded-lg object-contain"
          draggable={false}
        />

        {/* Google Docs corner resize handle when selected */}
        {isSelectedUi && (
          <>
            <div
              onMouseDown={startResize}
              title="Drag to resize"
              className="absolute -bottom-1.5 -right-1.5 h-3.5 w-3.5 cursor-nwse-resize rounded-xs border border-white bg-[#1A73E8] shadow"
            />
            <div
              onMouseDown={startResize}
              title="Drag to resize"
              className="absolute right-0 top-1/2 h-6 w-2 -translate-y-1/2 translate-x-1/2 cursor-ew-resize rounded-full bg-[#1A73E8] shadow"
            />
          </>
        )}
      </div>

      {/* Caption display (double-click to edit) / inline editor */}
      <div ref={captionBoxRef}>
      {editingCaption ? (
        <div
          className="mt-2 flex items-center gap-1.5"
          contentEditable={false}
          onMouseDown={(e) => e.stopPropagation()}
        >
          <input
            type="text"
            autoFocus
            value={captionDraft}
            onChange={(e) => setCaptionDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                commitCaptionEdit();
              } else if (e.key === 'Escape') {
                setEditingCaption(false);
              }
            }}
            placeholder="Write image caption..."
            className="min-w-[160px] flex-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-xs text-[var(--text-main)] outline-none focus:border-[var(--primary)]"
          />
          <button
            type="button"
            onClick={commitCaptionEdit}
            className="rounded-lg bg-[var(--primary)] px-2.5 py-1 text-xs font-semibold text-[var(--surface)]"
          >
            Save
          </button>
        </div>
      ) : (
        caption &&
        caption !== 'Story image' &&
        caption !== 'Image' && (
          <div
            onDoubleClick={(e) => {
              e.stopPropagation();
              openCaptionEdit();
            }}
            title="Double-click to edit caption"
            className="mt-3 cursor-text text-xs leading-normal italic text-[var(--text-muted)] hover:underline"
          >
            {caption}
          </div>
        )
      )}
      </div>

      {/* Floating Google Docs + AKHOR Mobile Control Bar (overlay, zero layout shift) */}
      {isSelectedUi && (
        <div
          ref={toolbarRef}
          contentEditable={false}
          onMouseDown={(e) => e.stopPropagation()}
          className={`absolute top-full z-40 mt-2 flex w-max max-w-[min(92vw,680px)] flex-wrap items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs text-[var(--text-main)] shadow-xl ${toolbarPosClass}`}
        >
          {/* Size Pills */}
          <div className="flex items-center gap-0.5 rounded-lg bg-[var(--elevated)] p-0.5">
            {(['SMALL', 'MEDIUM', 'FULL'] as ImageSize[]).map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => updateAttributes({ size: sz, customWidthPx: null })}
                className={`rounded-md px-2 py-1 text-[11px] font-semibold transition ${
                  size === sz && !customWidthPx
                    ? 'bg-[var(--soft-surface)] text-[var(--primary)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                }`}
              >
                {sz === 'SMALL' ? 'Small' : sz === 'MEDIUM' ? 'Medium' : 'Full'}
              </button>
            ))}
          </div>

          <div className="h-4 w-px bg-[var(--border)]" />

          {/* Alignment */}
          <div className="flex items-center gap-0.5">
            {(
              [
                ['LEFT', AlignLeft],
                ['CENTER', AlignCenter],
                ['RIGHT', AlignRight],
              ] as const
            ).map(([align, Icon]) => (
              <button
                key={align}
                type="button"
                onClick={() => updateAttributes({ alignment: align, wrapMode: 'BREAK' })}
                className={`rounded-md p-1.5 transition ${
                  alignment === align && wrapMode === 'BREAK'
                    ? 'bg-[var(--soft-surface)] text-[var(--primary)]'
                    : 'text-[var(--text-muted)] hover:bg-[var(--elevated)]'
                }`}
                title={`Align ${align.toLowerCase()}`}
              >
                <Icon className="h-3.5 w-3.5" />
              </button>
            ))}
          </div>

          <div className="h-4 w-px bg-[var(--border)]" />

          {/* Google Docs Text Wrap Mode */}
          <select
            aria-label="Image wrap mode"
            value={wrapMode}
            onChange={(e) => updateAttributes({ wrapMode: e.target.value as WrapMode })}
            className="h-7 rounded-lg border border-[var(--border)] bg-[var(--elevated)] px-2 text-[11px] font-medium outline-none"
          >
            <option value="BREAK">Break text</option>
            <option value="WRAP_LEFT">Wrap Left</option>
            <option value="WRAP_RIGHT">Wrap Right</option>
            <option value="INLINE">In line</option>
          </select>

          <div className="h-4 w-px bg-[var(--border)]" />

          {/* Caption / Replace / Remove */}
          <button
            type="button"
            onClick={() => {
              setCaptionDraft(caption === 'Story image' || caption === 'Image' ? '' : caption);
              setEditingCaption((v) => !v);
            }}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium hover:bg-[var(--elevated)]"
          >
            <Pencil className="h-3 w-3" />
            Caption
          </button>

          <button
            type="button"
            onClick={() => {
              const onReplace = extension.options?.onRequestReplaceImage as
                | ((update: (attrs: Record<string, unknown>) => void) => void)
                | undefined;
              onReplace?.(updateAttributes);
            }}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium hover:bg-[var(--elevated)]"
          >
            <ImageIcon className="h-3 w-3" />
            Replace
          </button>

          <button
            type="button"
            onClick={() => {
              const onRemove = extension.options?.onRemoveImage as
                | ((imgSrc: string) => void)
                | undefined;
              deleteNode();
              if (src) onRemove?.(src);
            }}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-[var(--error)] hover:bg-[var(--error)]/10"
          >
            <Trash2 className="h-3 w-3" />
            Remove
          </button>
        </div>
      )}
      </div>
    </NodeViewWrapper>
  );
}

export interface AkhorImageOptions extends ImageOptions {
  onRequestReplaceImage?: (update: (attrs: Record<string, unknown>) => void) => void;
  onRemoveImage?: (src: string) => void;
}

export const AkhorImageExtension = Image.extend<AkhorImageOptions>({
  group: 'block',
  inline: false,
  draggable: true,
  addOptions() {
    return {
      ...this.parent?.(),
      inline: false,
      allowBase64: true,
      HTMLAttributes: {},
      onRequestReplaceImage: undefined,
      onRemoveImage: undefined,
    };
  },
  addAttributes() {
    return {
      ...this.parent?.(),
      size: { default: 'FULL' },
      alignment: { default: 'CENTER' },
      wrapMode: { default: 'BREAK' },
      customWidthPx: { default: null },
    };
  },
  addNodeView() {
    return ReactNodeViewRenderer(AkhorImageNodeView);
  },
});

function AkhorDividerNodeView({ deleteNode }: NodeViewProps) {
  return (
    <NodeViewWrapper className="my-5 flex items-center gap-3 select-none" contentEditable={false}>
      <div className="h-px flex-1 bg-[var(--border)]" />
      <span className="text-xs text-[var(--text-muted)]">✦</span>
      <div className="h-px flex-1 bg-[var(--border)]" />
      <button
        type="button"
        onClick={() => deleteNode()}
        title="Remove divider"
        className="flex h-6 w-6 items-center justify-center rounded-full text-[var(--text-muted)] transition hover:bg-[var(--error)]/10 hover:text-[var(--error)]"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </NodeViewWrapper>
  );
}

export const AkhorDividerExtension = HorizontalRule.extend({
  addNodeView() {
    return ReactNodeViewRenderer(AkhorDividerNodeView);
  },
});

export const AkhorSpacingExtension = Extension.create({
  name: 'akhorSpacing',
  addGlobalAttributes() {
    return [
      {
        types: ['paragraph', 'heading'],
        attributes: {
          lineHeight: {
            default: null,
            parseHTML: (element) => element.style.lineHeight || null,
            renderHTML: (attributes) =>
              attributes.lineHeight ? { style: `line-height: ${attributes.lineHeight}` } : {},
          },
          spaceBefore: {
            default: null,
            parseHTML: (element) => element.style.marginTop || null,
            renderHTML: (attributes) =>
              attributes.spaceBefore ? { style: `margin-top: ${attributes.spaceBefore}` } : {},
          },
          spaceAfter: {
            default: null,
            parseHTML: (element) => element.style.marginBottom || null,
            renderHTML: (attributes) =>
              attributes.spaceAfter ? { style: `margin-bottom: ${attributes.spaceAfter}` } : {},
          },
        },
      },
    ];
  },
});

export const AkhorFontSizeExtension = Extension.create({
  name: 'akhorFontSize',
  addGlobalAttributes() {
    return [
      {
        types: ['textStyle'],
        attributes: {
          fontSize: {
            default: null,
            parseHTML: (element) => element.style.fontSize || null,
            renderHTML: (attributes) =>
              attributes.fontSize ? { style: `font-size: ${attributes.fontSize}` } : {},
          },
        },
      },
    ];
  },
});
