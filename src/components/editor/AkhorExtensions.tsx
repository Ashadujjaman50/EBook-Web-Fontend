'use client';

import HorizontalRule from '@tiptap/extension-horizontal-rule';
import Image, { type ImageOptions } from '@tiptap/extension-image';
import { NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from '@tiptap/react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Image as ImageIcon,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import { useRef, useState } from 'react';
import type { BlockAlignment, ImageSize } from '@/types/akhor';

type WrapMode = 'BREAK' | 'WRAP_LEFT' | 'WRAP_RIGHT' | 'INLINE';

function AkhorImageNodeView({ node, updateAttributes, deleteNode, selected, extension }: NodeViewProps) {
  const src = String(node.attrs.src || '');
  const caption = String(node.attrs.title || node.attrs.alt || '');
  const size = (node.attrs.size as ImageSize) || 'FULL';
  const alignment = (node.attrs.alignment as BlockAlignment) || 'CENTER';
  const wrapMode = (node.attrs.wrapMode as WrapMode) || 'BREAK';
  const customWidthPx = node.attrs.customWidthPx ? Number(node.attrs.customWidthPx) : null;

  const [editingCaption, setEditingCaption] = useState(false);
  const [captionDraft, setCaptionDraft] = useState(caption);
  const imgRef = useRef<HTMLImageElement | null>(null);

  const widthStyle = customWidthPx
    ? `${customWidthPx}px`
    : size === 'SMALL'
      ? '42%'
      : size === 'MEDIUM'
        ? '70%'
        : '100%';

  const wrapperClass =
    wrapMode === 'WRAP_LEFT'
      ? 'float-left mr-4 mb-2 max-w-[55%]'
      : wrapMode === 'WRAP_RIGHT'
        ? 'float-right ml-4 mb-2 max-w-[55%]'
        : wrapMode === 'INLINE'
          ? 'inline-block align-middle mx-1'
          : 'my-2 flex flex-col w-full';

  const alignItemsClass =
    alignment === 'LEFT'
      ? 'items-start text-left'
      : alignment === 'RIGHT'
        ? 'items-end text-right'
        : 'items-center text-center';

  function startResize(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startWidth = imgRef.current?.getBoundingClientRect().width || 360;

    function onMove(ev: MouseEvent) {
      const nextWidth = Math.max(140, Math.min(920, Math.round(startWidth + (ev.clientX - startX))));
      updateAttributes({ customWidthPx: nextWidth });
    }
    function onUp() {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    }
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  }

  return (
    <NodeViewWrapper className={`relative ${wrapperClass} ${wrapMode === 'BREAK' ? alignItemsClass : ''}`}>
      <div
        className={`group relative inline-block max-w-full rounded-lg leading-none transition ${
          selected ? 'ring-2 ring-[#1A73E8]' : 'hover:ring-1 hover:ring-[var(--border)]'
        }`}
        style={{ width: widthStyle }}
      >
        <img
          ref={imgRef}
          src={src}
          alt={caption || 'Story image'}
          className="block h-auto w-full rounded-lg object-contain"
          draggable={false}
        />

        {/* Google Docs corner resize handle when selected */}
        {selected && (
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

      {/* Caption display / inline editor */}
      {editingCaption ? (
        <div className="mt-2 flex items-center gap-1.5" contentEditable={false}>
          <input
            type="text"
            value={captionDraft}
            onChange={(e) => setCaptionDraft(e.target.value)}
            placeholder="Write image caption..."
            className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-xs outline-none focus:border-[var(--primary)]"
          />
          <button
            type="button"
            onClick={() => {
              updateAttributes({ title: captionDraft.trim(), alt: captionDraft.trim() || 'Image' });
              setEditingCaption(false);
            }}
            className="rounded-lg bg-[var(--primary)] px-2.5 py-1 text-xs font-semibold text-[var(--surface)]"
          >
            Save
          </button>
        </div>
      ) : (
        caption &&
        caption !== 'Story image' &&
        caption !== 'Image' && (
          <p className="mt-1.5 text-xs italic text-[var(--text-muted)]">{caption}</p>
        )
      )}

      {/* Floating Google Docs + AKHOR Mobile Control Bar (overlay, zero layout shift) */}
      {selected && (
        <div
          contentEditable={false}
          className="absolute left-1/2 top-full z-40 mt-2 flex w-max max-w-[min(92vw,680px)] -translate-x-1/2 flex-wrap items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs text-[var(--text-main)] shadow-xl"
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
            onClick={() => deleteNode()}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-[var(--error)] hover:bg-[var(--error)]/10"
          >
            <Trash2 className="h-3 w-3" />
            Remove
          </button>
        </div>
      )}
    </NodeViewWrapper>
  );
}

export interface AkhorImageOptions extends ImageOptions {
  onRequestReplaceImage?: (update: (attrs: Record<string, unknown>) => void) => void;
}

export const AkhorImageExtension = Image.extend<AkhorImageOptions>({
  addOptions() {
    return {
      ...this.parent?.(),
      inline: true,
      allowBase64: true,
      HTMLAttributes: {},
      onRequestReplaceImage: undefined,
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
