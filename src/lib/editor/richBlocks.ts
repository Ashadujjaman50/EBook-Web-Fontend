import type { JSONContent } from '@tiptap/react';
import type { BlockAlignment, ImageSize, RichBlock } from '@/types/akhor';
import { resolveMediaUrl } from '@/lib/api/client';
import { toCanonicalDrawableRef } from '@/lib/defaultPlates';

function makeId(prefix = 'blk') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function parseRichBlocks(raw: RichBlock[] | string | null | undefined): RichBlock[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return raw.trim()
      ? [{ id: makeId(), type: 'PARAGRAPH', text: raw, alignment: 'LEFT' }]
      : [];
  }
}

export function richBlocksToTipTapDoc(raw: RichBlock[] | string | null | undefined): JSONContent {
  const blocks = parseRichBlocks(raw);
  if (blocks.length === 0) {
    return {
      type: 'doc',
      content: [{ type: 'paragraph' }],
    };
  }

  const content: JSONContent[] = [];

  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i];
    const textAlign = (block.alignment || 'LEFT').toLowerCase();
    const inlineContent: JSONContent[] | undefined =
      Array.isArray(block.tiptapContent) && block.tiptapContent.length > 0
        ? (block.tiptapContent as JSONContent[])
        : block.text
          ? [{ type: 'text', text: block.text }]
          : undefined;
    const textNode = inlineContent;

    switch (block.type) {
      case 'HEADING':
        content.push({
          type: 'heading',
          attrs: {
            level: block.level || 2,
            textAlign,
            ...(block.lineHeight ? { lineHeight: block.lineHeight } : {}),
            ...(block.spaceBefore ? { spaceBefore: block.spaceBefore } : {}),
            ...(block.spaceAfter ? { spaceAfter: block.spaceAfter } : {}),
          },
          content: textNode,
        });
        break;
      case 'QUOTE':
        content.push({
          type: 'blockquote',
          content: [
            {
              type: 'paragraph',
              attrs: { textAlign },
              content: textNode,
            },
          ],
        });
        break;
      case 'BULLET':
        content.push({
          type: 'bulletList',
          content: [
            {
              type: 'listItem',
              content: [{ type: 'paragraph', attrs: { textAlign }, content: textNode }],
            },
          ],
        });
        break;
      case 'NUMBERED':
        content.push({
          type: 'orderedList',
          content: [
            {
              type: 'listItem',
              content: [{ type: 'paragraph', attrs: { textAlign }, content: textNode }],
            },
          ],
        });
        break;
      case 'DIVIDER':
        content.push({ type: 'horizontalRule' });
        break;
      case 'IMAGE': {
        const imgCaption = block.imageCaption ?? block.caption ?? '';
        const imgAlign = block.imageAlignment ?? block.alignment ?? 'CENTER';
        const wrapMode = block.wrapMode || 'BREAK';
        content.push({
          type: 'image',
          attrs: {
            src: resolveMediaUrl(block.imageUri),
            alt: imgCaption || 'Story image',
            title: imgCaption,
            size: block.imageSize || 'FULL',
            alignment: imgAlign,
            wrapMode,
            customWidthPx: block.customWidthPx ?? null,
          },
        });
        break;
      }
      default:
        content.push({
          type: 'paragraph',
          attrs: {
            textAlign,
            ...(block.lineHeight ? { lineHeight: block.lineHeight } : {}),
            ...(block.spaceBefore ? { spaceBefore: block.spaceBefore } : {}),
            ...(block.spaceAfter ? { spaceAfter: block.spaceAfter } : {}),
          },
          content: textNode,
        });
        break;
    }
  }

  return { type: 'doc', content };
}

function extractText(node: JSONContent | undefined): string {
  if (!node) return '';
  if (node.text) return node.text;
  if (!Array.isArray(node.content)) return '';
  return node.content.map(extractText).join('');
}

function toAlignment(align?: string): BlockAlignment {
  switch ((align || '').toUpperCase()) {
    case 'CENTER':
      return 'CENTER';
    case 'RIGHT':
      return 'RIGHT';
    case 'JUSTIFY':
      return 'JUSTIFY';
    default:
      return 'LEFT';
  }
}

export function tipTapDocToRichBlocks(doc: JSONContent): RichBlock[] {
  const nodes = doc.content || [];
  const blocks: RichBlock[] = [];

  for (const node of nodes) {
    switch (node.type) {
      case 'heading':
        blocks.push({
          id: makeId(),
          type: 'HEADING',
          level: Number(node.attrs?.level || 2),
          text: extractText(node),
          tiptapContent: Array.isArray(node.content) ? (node.content as Record<string, unknown>[]) : null,
          alignment: toAlignment(node.attrs?.textAlign),
          lineHeight: (node.attrs?.lineHeight as string | null) || null,
          spaceBefore: (node.attrs?.spaceBefore as string | null) || null,
          spaceAfter: (node.attrs?.spaceAfter as string | null) || null,
        });
        break;
      case 'blockquote':
        blocks.push({
          id: makeId(),
          type: 'QUOTE',
          text: extractText(node),
          alignment: toAlignment(node.attrs?.textAlign),
        });
        break;
      case 'bulletList':
        for (const item of node.content || []) {
          blocks.push({
            id: makeId(),
            type: 'BULLET',
            text: extractText(item),
            alignment: 'LEFT',
          });
        }
        break;
      case 'orderedList':
        for (const item of node.content || []) {
          blocks.push({
            id: makeId(),
            type: 'NUMBERED',
            text: extractText(item),
            alignment: 'LEFT',
          });
        }
        break;
      case 'horizontalRule':
        blocks.push({ id: makeId(), type: 'DIVIDER' });
        break;
      case 'image': {
        const cap = node.attrs?.title || node.attrs?.alt || null;
        const cleanCap = cap === 'Story image' || cap === 'Image' ? null : cap;
        const align = toAlignment(node.attrs?.alignment as string | undefined);
        blocks.push({
          id: makeId('img'),
          type: 'IMAGE',
          imageUri: toCanonicalDrawableRef(String(node.attrs?.src || '')),
          caption: cleanCap,
          imageCaption: cleanCap,
          imageSize: ((node.attrs?.size as ImageSize) || 'FULL') as ImageSize,
          alignment: align,
          imageAlignment: align,
          wrapMode: (node.attrs?.wrapMode as RichBlock['wrapMode']) || 'BREAK',
          customWidthPx: node.attrs?.customWidthPx ? Number(node.attrs.customWidthPx) : null,
        });
        break;
      }
      default: {
        // When Image has inline: true, TipTap places image nodes inside paragraph.content.
        // Emit text runs and image nodes in order so inline images are never dropped on save.
        const children = node.content || [];
        const hasInlineImage = children.some((c) => c.type === 'image');
        if (!hasInlineImage) {
          blocks.push({
            id: makeId(),
            type: 'PARAGRAPH',
            text: extractText(node),
            tiptapContent: Array.isArray(node.content) ? (node.content as Record<string, unknown>[]) : null,
            alignment: toAlignment(node.attrs?.textAlign),
            lineHeight: (node.attrs?.lineHeight as string | null) || null,
            spaceBefore: (node.attrs?.spaceBefore as string | null) || null,
            spaceAfter: (node.attrs?.spaceAfter as string | null) || null,
          });
        } else {
          let textBuffer = '';
          const flushText = () => {
            if (textBuffer.length > 0) {
              blocks.push({
                id: makeId(),
                type: 'PARAGRAPH',
                text: textBuffer,
                alignment: toAlignment(node.attrs?.textAlign),
                lineHeight: (node.attrs?.lineHeight as string | null) || null,
                spaceBefore: (node.attrs?.spaceBefore as string | null) || null,
                spaceAfter: (node.attrs?.spaceAfter as string | null) || null,
              });
              textBuffer = '';
            }
          };
          for (const child of children) {
            if (child.type === 'image') {
              flushText();
              const cap = child.attrs?.title || child.attrs?.alt || null;
              const cleanCap = cap === 'Story image' || cap === 'Image' ? null : cap;
              const align = toAlignment(child.attrs?.alignment as string | undefined);
              blocks.push({
                id: makeId('img'),
                type: 'IMAGE',
                imageUri: toCanonicalDrawableRef(String(child.attrs?.src || '')),
                caption: cleanCap,
                imageCaption: cleanCap,
                imageSize: ((child.attrs?.size as ImageSize) || 'FULL') as ImageSize,
                alignment: align,
                imageAlignment: align,
                wrapMode: (child.attrs?.wrapMode as RichBlock['wrapMode']) || 'BREAK',
                customWidthPx: child.attrs?.customWidthPx ? Number(child.attrs.customWidthPx) : null,
              });
            } else {
              textBuffer += extractText(child);
            }
          }
          flushText();
        }
        break;
      }
    }
  }

  return blocks;
}

export function countWordsAndChars(blocks: RichBlock[]): { wordCount: number; characterCount: number } {
  const text = blocks
    .map((b) => b.text || '')
    .join(' ')
    .trim();
  const wordCount = text ? text.split(/\s+/).length : 0;
  const characterCount = text.length;
  return { wordCount, characterCount };
}
