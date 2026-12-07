import { resolveMediaUrl } from '@/lib/api/client';
import { parseRichBlocks } from '@/lib/editor/richBlocks';
import type { Book, Chapter } from '@/types/akhor';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function safeFileName(title: string, ext: string): string {
  const clean = (title || 'akhor-book')
    .trim()
    .replace(/[\\/:*?"<>|]+/g, '')
    .replace(/\s+/g, '_')
    .slice(0, 60);
  return `${clean || 'akhor-book'}.${ext}`;
}

function downloadBlob(content: string, mime: string, fileName: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function buildBookHtmlDocument(
  book: Book,
  chapters: Chapter[],
  options: { forPdf?: boolean } = {},
): string {
  const sorted = [...chapters].sort((a, b) => a.chapterNumber - b.chapterNumber);
  const chaptersHtml = sorted
    .map((ch) => {
      const blocks = parseRichBlocks(ch.contentJson);
      const bodyHtml = blocks
        .map((b) => {
          if (b.type === 'HEADING') {
            return `<h3>${escapeHtml(b.text || '')}</h3>`;
          }
          if (b.type === 'QUOTE') {
            return `<blockquote>${escapeHtml(b.text || '')}</blockquote>`;
          }
          if (b.type === 'DIVIDER') {
            return `<hr class="divider" />`;
          }
          if (b.type === 'IMAGE' && b.imageUri) {
            const src = resolveMediaUrl(b.imageUri);
            const cap = b.imageCaption ?? b.caption;
            return `<figure><img crossorigin="anonymous" src="${escapeHtml(src)}" alt="${escapeHtml(cap || 'Image')}" />${
              cap && cap !== 'Story image' && cap !== 'Image'
                ? `<figcaption>${escapeHtml(cap)}</figcaption>`
                : ''
            }</figure>`;
          }
          return `<p>${escapeHtml(b.text || '')}</p>`;
        })
        .join('\n');

      return `
        <section class="chapter">
          <div class="ch-num">CHAPTER ${ch.chapterNumber}</div>
          <h2>${escapeHtml(ch.title)}</h2>
          ${bodyHtml}
        </section>`;
    })
    .join('\n');

  const bg = options.forPdf ? '#FFFFFF' : '#FAFAF6';
  const bodyPadding = options.forPdf ? '36px 48px' : '48px 28px';

  return `<!DOCTYPE html>
<html lang="bn">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(book.title)} — AKHOR</title>
  <link href="https://fonts.googleapis.com/css2?family=Noto+Serif+Bengali:wght@400;600;700&display=swap" rel="stylesheet" />
  <style>
    * { box-sizing: border-box; }
    body { font-family: 'Noto Serif Bengali', Georgia, serif; max-width: 760px; margin: 0 auto; padding: ${bodyPadding}; color: #252B26; background: ${bg}; line-height: 1.9; }
    header { text-align: center; border-bottom: 1px solid #E4E6DE; padding-bottom: 24px; margin-bottom: 32px; }
    h1 { font-size: 2rem; margin: 0; color: #1E241F; }
    .subtitle { color: #596B58; margin-top: 8px; font-size: 1.05rem; }
    .author { color: #72786F; margin-top: 8px; font-size: 0.9rem; }
    .synopsis { margin-top: 16px; color: #4A524B; font-style: italic; }
    .chapter { margin-bottom: 42px; page-break-before: auto; }
    .ch-num { font-size: 0.75rem; letter-spacing: 0.12em; color: #596B58; font-weight: 700; }
    h2 { font-size: 1.5rem; margin: 4px 0 16px; color: #1E241F; }
    h3 { font-size: 1.2rem; margin: 20px 0 10px; color: #1E241F; }
    p { margin: 0 0 14px; white-space: pre-wrap; }
    blockquote { border-left: 3px solid #596B58; padding-left: 16px; color: #555555; font-style: italic; margin: 16px 0; }
    figure { margin: 20px 0; text-align: center; }
    figure img { max-width: 100%; border-radius: 8px; }
    figcaption { font-size: 0.85rem; color: #72786F; font-style: italic; margin-top: 8px; }
    hr.divider { border: none; border-top: 1px solid #D5DACF; margin: 24px 0; }
    @media print { body { background: #FFFFFF; padding: 24px; } .chapter { page-break-after: always; } }
  </style>
</head>
<body>
  <header>
    <h1>${escapeHtml(book.title)}</h1>
    ${book.subtitle ? `<div class="subtitle">${escapeHtml(book.subtitle)}</div>` : ''}
    <div class="author">By ${escapeHtml(book.authorName || 'AKHOR Author')}</div>
    ${book.description ? `<p class="synopsis">${escapeHtml(book.description)}</p>` : ''}
  </header>
  ${chaptersHtml}
</body>
</html>`;
}

export function exportBookAsHtml(book: Book, chapters: Chapter[]) {
  const html = buildBookHtmlDocument(book, chapters);
  downloadBlob(html, 'text/html;charset=utf-8', safeFileName(book.title, 'html'));
}

export function exportBookAsPlainText(book: Book, chapters: Chapter[]) {
  const sorted = [...chapters].sort((a, b) => a.chapterNumber - b.chapterNumber);
  const lines: string[] = [
    book.title,
    book.subtitle ? book.subtitle : '',
    `By ${book.authorName || 'AKHOR Author'}`,
    '',
    book.description ? `${book.description}\n` : '',
    '========================================',
    '',
  ];

  for (const ch of sorted) {
    lines.push(`CHAPTER ${ch.chapterNumber}: ${ch.title}`);
    lines.push('----------------------------------------');
    const blocks = parseRichBlocks(ch.contentJson);
    for (const b of blocks) {
      if (b.type === 'DIVIDER') {
        lines.push('--- * ---');
      } else if (b.type === 'IMAGE') {
        const cap = b.imageCaption ?? b.caption;
        lines.push(`[Image${cap ? `: ${cap}` : ''}]`);
      } else if (b.text) {
        lines.push(b.text);
      }
      lines.push('');
    }
    lines.push('');
  }

  downloadBlob(lines.join('\n'), 'text/plain;charset=utf-8', safeFileName(book.title, 'txt'));
}

export function printBook(book: Book, chapters: Chapter[]) {
  const html = buildBookHtmlDocument(book, chapters);
  const win = window.open('', '_blank', 'width=900,height=720');
  if (!win) {
    exportBookAsHtml(book, chapters);
    return;
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
  setTimeout(() => {
    win.print();
  }, 500);
}

export async function exportBookAsPdf(book: Book, chapters: Chapter[]): Promise<void> {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
    import('html2canvas'),
    import('jspdf'),
  ]);

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.left = '-99999px';
  iframe.style.top = '0';
  iframe.style.width = '794px';
  iframe.style.height = '1123px';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  try {
    const doc = iframe.contentDocument;
    if (!doc) throw new Error('Unable to initialize PDF document');

    doc.open();
    doc.write(buildBookHtmlDocument(book, chapters, { forPdf: true }));
    doc.close();

    // Wait for Google Fonts (Noto Serif Bengali) and images to settle
    await Promise.race([
      doc.fonts?.ready ?? Promise.resolve(),
      new Promise((resolve) => setTimeout(resolve, 2500)),
    ]);

    const imgs = Array.from(doc.querySelectorAll('img'));
    await Promise.race([
      Promise.all(
        imgs.map(
          (img) =>
            img.complete
              ? Promise.resolve()
              : new Promise((resolve) => {
                  img.onload = resolve;
                  img.onerror = resolve;
                }),
        ),
      ),
      new Promise((resolve) => setTimeout(resolve, 3500)),
    ]);

    const contentHeight = Math.max(doc.body.scrollHeight, 1123);
    iframe.style.height = `${contentHeight + 40}px`;

    const canvas = await html2canvas(doc.body, {
      scale: 2,
      useCORS: true,
      allowTaint: false,
      backgroundColor: '#FFFFFF',
      width: 794,
      windowWidth: 794,
    });

    const pdf = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4' });
    const pageWidthMm = pdf.internal.pageSize.getWidth();
    const pageHeightMm = pdf.internal.pageSize.getHeight();
    const marginMm = 10;
    const usableWidthMm = pageWidthMm - marginMm * 2;
    const usableHeightMm = pageHeightMm - marginMm * 2;

    const pxPerMm = canvas.width / usableWidthMm;
    const pageHeightPx = Math.floor(usableHeightMm * pxPerMm);

    let offsetY = 0;
    let pageIndex = 0;

    while (offsetY < canvas.height) {
      const sliceHeightPx = Math.min(pageHeightPx, canvas.height - offsetY);
      const pageCanvas = document.createElement('canvas');
      pageCanvas.width = canvas.width;
      pageCanvas.height = sliceHeightPx;
      const ctx = pageCanvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
        ctx.drawImage(
          canvas,
          0,
          offsetY,
          canvas.width,
          sliceHeightPx,
          0,
          0,
          canvas.width,
          sliceHeightPx,
        );
      }

      if (pageIndex > 0) pdf.addPage();
      const sliceHeightMm = sliceHeightPx / pxPerMm;
      pdf.addImage(
        pageCanvas.toDataURL('image/jpeg', 0.94),
        'JPEG',
        marginMm,
        marginMm,
        usableWidthMm,
        sliceHeightMm,
      );

      offsetY += sliceHeightPx;
      pageIndex += 1;
    }

    pdf.save(safeFileName(book.title, 'pdf'));
  } finally {
    iframe.remove();
  }
}
