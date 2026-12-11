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
  hideText = false,
  className = 'h-56 w-40',
}: {
  title: string;
  subtitle?: string | null;
  authorName?: string | null;
  coverTemplate?: string;
  coverColorHex?: string | null;
  coverImageUri?: string | null;
  hideText?: boolean;
  className?: string;
}) {
  const { bgHex, titleHex } = parseCoverColors(coverColorHex);
  const resolvedCover = resolveMediaUrl(coverImageUri);
  const imgSrc =
    resolvedCover ||
    (coverTemplate === 'BOTANICAL_PRINT' ? '/assets/plates/img_cover_botanical.jpg' : '');
  const isDarkTitleInk = titleHex.toUpperCase() === '#252B26';

  return (
    <div
      className={`relative flex flex-col justify-between overflow-hidden rounded-l-[5px] rounded-r-xl p-4 text-center shadow-lg select-none ${className}`}
      style={{
        background: `linear-gradient(155deg, ${bgHex}F2 0%, ${bgHex} 58%, #111813 145%)`,
      }}
    >
      {/* Photo / Botanical Art Layer */}
      {imgSrc && (coverTemplate === 'CUSTOM_IMAGE' || coverTemplate === 'BOTANICAL_PRINT' || Boolean(resolvedCover)) ? (
        <>
          <img
            src={imgSrc}
            alt={title || 'Book cover'}
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background: isDarkTitleInk
                ? 'linear-gradient(180deg, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0.34) 50%, rgba(255,255,255,0.52) 100%)'
                : 'linear-gradient(180deg, rgba(0,0,0,0.16) 0%, rgba(0,0,0,0.14) 50%, rgba(0,0,0,0.68) 100%)',
            }}
          />
        </>
      ) : (
        /* Exact 1:1 Android Bookstore Cover Illustrations per Template */
        <svg
          className="pointer-events-none absolute inset-0 h-full w-full"
          viewBox="0 0 200 294"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {coverTemplate === 'CLASSIC_SPINE' && (
            <>
              <defs>
                <radialGradient id="classicGlow" cx="78%" cy="22%" r="72%">
                  <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.18" />
                  <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
                </radialGradient>
              </defs>
              <circle cx="156" cy="65" r="144" fill="url(#classicGlow)" />
              <rect x="0" y="0" width="19" height="294" fill="rgba(0,0,0,0.22)" />
              <line x1="19" y1="0" x2="19" y2="294" stroke="#A3B9A2" strokeOpacity="0.65" strokeWidth="1.5" />
              <path
                d="M 0 247 Q 90 223 200 259 L 200 294 L 0 294 Z"
                fill="rgba(255,255,255,0.08)"
              />
            </>
          )}

          {coverTemplate === 'EDITORIAL_FRAME' && (
            <>
              <rect
                x="17"
                y="17"
                width="166"
                height="260"
                rx="8"
                fill="none"
                stroke="#EFE6D5"
                strokeOpacity="0.68"
                strokeWidth="1.8"
              />
              <rect
                x="24"
                y="24"
                width="152"
                height="246"
                rx="5"
                fill="none"
                stroke="#FFFFFF"
                strokeOpacity="0.25"
                strokeWidth="0.9"
              />
              <circle cx="100" cy="65" r="18" fill="#A3B9A2" fillOpacity="0.35" />
            </>
          )}

          {coverTemplate === 'DUOTONE_ARCH' && (
            <>
              <rect
                x="28"
                y="47"
                width="144"
                height="212"
                rx="72"
                fill="rgba(255,255,255,0.14)"
                stroke="rgba(255,255,255,0.22)"
                strokeWidth="1"
              />
              <circle cx="144" cy="76" r="28" fill="#A3B9A2" fillOpacity="0.32" />
            </>
          )}

          {coverTemplate === 'CLASSIC_ARCH' && (
            <path
              d="M 20 294 L 20 112 A 80 80 0 0 1 180 112 L 180 294 Z"
              fill="rgba(0,0,0,0.15)"
              stroke={titleHex}
              strokeOpacity="0.30"
              strokeWidth="1.2"
            />
          )}

          {coverTemplate === 'MINIMAL_TYPE' && (
            <>
              <circle cx="184" cy="250" r="96" fill="rgba(255,255,255,0.11)" />
              <rect x="28" y="41" width="44" height="4.5" rx="2" fill="#EFE6D5" fillOpacity="0.8" />
            </>
          )}
        </svg>
      )}

      {/* Realistic physical spine lighting + right paper-edge bevel */}
      <div
        className="pointer-events-none absolute inset-y-0 left-0 w-[9px]"
        style={{
          background:
            'linear-gradient(90deg, rgba(0,0,0,0.28) 0%, rgba(255,255,255,0.16) 55%, transparent 100%)',
        }}
      />
      <div className="pointer-events-none absolute inset-y-0 right-0 w-[2px] bg-white/20" />

      {!hideText && (
        <>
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
        </>
      )}
    </div>
  );
}
