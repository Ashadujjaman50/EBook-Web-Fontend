'use client';

import { resolveMediaUrl } from '@/lib/api/client';
import { parseCoverColors } from '@/lib/bookMeta';

export function BookCoverCard({
  title,
  subtitle,
  authorName,
  coverTemplate = 'CLASSIC_SPINE',
  coverColorHex,
  coverImageUri,
  className = 'h-56 w-40',
}: {
  title: string;
  subtitle?: string | null;
  authorName?: string | null;
  coverTemplate?: string;
  coverColorHex?: string | null;
  coverImageUri?: string | null;
  className?: string;
}) {
  const { bgHex, titleHex } = parseCoverColors(coverColorHex);
  const imgSrc = resolveMediaUrl(coverImageUri);

  return (
    <div
      className={`relative flex flex-col justify-between overflow-hidden rounded-xl p-4 text-center shadow-lg select-none ${className}`}
      style={{
        background: `linear-gradient(155deg, ${bgHex}EE 0%, ${bgHex} 60%, #111813 140%)`,
      }}
    >
      {imgSrc && (
        <img
          src={imgSrc}
          alt={title || 'Book cover'}
          className="absolute inset-0 h-full w-full object-cover opacity-85"
        />
      )}

      {/* Subtle spine shadow */}
      <div className="pointer-events-none absolute inset-y-0 left-0 w-3 bg-gradient-to-r from-black/30 to-transparent" />

      {/* Template accents */}
      {coverTemplate === 'EDITORIAL_FRAME' && (
        <div
          className="pointer-events-none absolute inset-2.5 rounded-lg border border-white/35"
          style={{ borderColor: `${titleHex}55` }}
        />
      )}
      {coverTemplate === 'DUOTONE_ARCH' && (
        <div
          className="pointer-events-none absolute inset-x-4 bottom-0 top-6 rounded-t-full border border-white/25 bg-black/15"
          style={{ borderColor: `${titleHex}44` }}
        />
      )}

      <div className="relative z-10 mt-6 flex flex-1 flex-col items-center justify-center px-1">
        <div className={imgSrc ? 'rounded-lg bg-black/30 px-2 py-1.5 backdrop-blur-[1px]' : ''}>
          <h3
            className="serif-font line-clamp-3 text-base font-bold leading-snug"
            style={{ color: titleHex }}
          >
            {title.trim() || 'Untitled Story'}
          </h3>
          {subtitle && (
            <p
              className="mt-1 line-clamp-2 text-[11px] opacity-85"
              style={{ color: titleHex }}
            >
              {subtitle}
            </p>
          )}
        </div>
      </div>

      <div className="relative z-10 flex flex-col items-center gap-1.5">
        <div className="h-0.5 w-6 rounded-full opacity-70" style={{ backgroundColor: titleHex }} />
        <p
          className="line-clamp-1 text-[10px] font-semibold uppercase tracking-widest opacity-90"
          style={{ color: titleHex }}
        >
          {(authorName || 'AKHOR AUTHOR').toUpperCase()}
        </p>
      </div>
    </div>
  );
}
