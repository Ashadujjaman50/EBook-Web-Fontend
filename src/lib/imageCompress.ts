export interface CompressedImageResult {
  blob: Blob;
  fileName: string;
  mimeType: string;
  originalBytes: number;
  compressedBytes: number;
}

const MAX_DIMENSION_PX = 1600;
const SKIP_BELOW_BYTES = 80 * 1024; // 80 KB

function replaceFileExt(fileName: string, ext: string): string {
  const base = fileName.replace(/\.[a-zA-Z0-9]+$/, '');
  return `${base || 'image'}.${ext}`;
}

async function loadImageSource(
  blob: Blob,
): Promise<{ source: CanvasImageSource; width: number; height: number; cleanup: () => void }> {
  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(blob);
    return {
      source: bitmap,
      width: bitmap.width,
      height: bitmap.height,
      cleanup: () => bitmap.close(),
    };
  }
  const url = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = url;
    });
    return {
      source: img,
      width: img.naturalWidth || img.width,
      height: img.naturalHeight || img.height,
      cleanup: () => URL.revokeObjectURL(url),
    };
  } catch (err) {
    URL.revokeObjectURL(url);
    throw err;
  }
}

function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((b) => resolve(b), mime, quality);
  });
}

/**
 * Compresses and downscales an image before uploading to cloud storage.
 * Uses WebP (quality 0.80) with JPEG (0.82) fallback, capping the longest side at 1600px.
 * Falls back safely to the original file if compression isn't supported or doesn't reduce size.
 */
export async function compressImageForUpload(
  input: File | Blob,
  fileName: string,
  maxDimensionPx = MAX_DIMENSION_PX,
): Promise<CompressedImageResult> {
  const originalType = input.type || 'image/jpeg';
  const originalBytes = input.size;

  if (
    typeof window === 'undefined' ||
    !originalType.startsWith('image/') ||
    originalBytes <= SKIP_BELOW_BYTES
  ) {
    return {
      blob: input,
      fileName,
      mimeType: originalType,
      originalBytes,
      compressedBytes: originalBytes,
    };
  }

  let loaded: Awaited<ReturnType<typeof loadImageSource>> | null = null;
  try {
    loaded = await loadImageSource(input);
    const { width, height } = loaded;
    if (!width || !height) {
      return {
        blob: input,
        fileName,
        mimeType: originalType,
        originalBytes,
        compressedBytes: originalBytes,
      };
    }

    const scale = Math.min(1, maxDimensionPx / Math.max(width, height));
    const targetW = Math.max(1, Math.round(width * scale));
    const targetH = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return {
        blob: input,
        fileName,
        mimeType: originalType,
        originalBytes,
        compressedBytes: originalBytes,
      };
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(loaded.source, 0, 0, targetW, targetH);

    // Prefer WebP (smaller & supports transparency), fallback to JPEG
    let compressed = await canvasToBlob(canvas, 'image/webp', 0.8);
    let outMime = 'image/webp';
    let outExt = 'webp';

    if (!compressed || compressed.type !== 'image/webp') {
      compressed = await canvasToBlob(canvas, 'image/jpeg', 0.82);
      outMime = 'image/jpeg';
      outExt = 'jpg';
    }

    if (compressed && compressed.size > 0 && compressed.size < originalBytes) {
      return {
        blob: compressed,
        fileName: replaceFileExt(fileName, outExt),
        mimeType: outMime,
        originalBytes,
        compressedBytes: compressed.size,
      };
    }

    return {
      blob: input,
      fileName,
      mimeType: originalType,
      originalBytes,
      compressedBytes: originalBytes,
    };
  } catch {
    return {
      blob: input,
      fileName,
      mimeType: originalType,
      originalBytes,
      compressedBytes: originalBytes,
    };
  } finally {
    loaded?.cleanup();
  }
}
