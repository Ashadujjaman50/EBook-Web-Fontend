'use client';

import { Check, ImagePlus, Upload, X } from 'lucide-react';
import { useState } from 'react';
import { BookCoverCard } from '@/components/books/BookCoverCard';
import { uploadMediaFile } from '@/lib/api/client';
import {
  COVER_PALETTE,
  COVER_TEMPLATES,
  encodeCoverColorHex,
  parseCoverColors,
  TITLE_TEXT_COLORS,
} from '@/lib/bookMeta';
import { DEFAULT_PLATES } from '@/lib/defaultPlates';

export function CoverDesignerModal({
  title,
  subtitle,
  authorName,
  initialTemplate,
  initialColorHex,
  initialCoverImageUri,
  onSave,
  onClose,
}: {
  title: string;
  subtitle?: string;
  authorName?: string;
  initialTemplate: string;
  initialColorHex: string;
  initialCoverImageUri?: string | null;
  onSave: (next: {
    coverTemplate: string;
    coverColorHex: string;
    coverImageUri: string | null;
  }) => void;
  onClose: () => void;
}) {
  const initialColors = parseCoverColors(initialColorHex);
  const [template, setTemplate] = useState(initialTemplate || 'CLASSIC_SPINE');
  const [bgHex, setBgHex] = useState(initialColors.bgHex);
  const [titleHex, setTitleHex] = useState(initialColors.titleHex);
  const [coverImageUri, setCoverImageUri] = useState<string | null>(initialCoverImageUri || null);
  const [uploading, setUploading] = useState(false);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
      <div className="w-full max-w-4xl rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
          <h3 className="serif-font text-lg font-bold">Design Book Cover</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--soft-surface)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Non-scrollable 2-Column Layout */}
        <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-12">
          {/* LEFT: Live Cover Preview + Upload */}
          <div className="flex flex-col items-center justify-between gap-4 rounded-2xl border border-[var(--border)] bg-[var(--elevated)] p-5 md:col-span-4">
            <div className="flex flex-1 items-center justify-center">
              <BookCoverCard
                title={title || 'Your Story Title'}
                subtitle={subtitle}
                authorName={authorName}
                coverTemplate={template}
                coverColorHex={encodeCoverColorHex(bgHex, titleHex)}
                coverImageUri={coverImageUri}
                className="h-64 w-44 shadow-md"
              />
            </div>

            <div className="w-full space-y-2">
              <label className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-xs font-semibold transition hover:bg-[var(--soft-surface)]">
                {uploading ? (
                  <ImagePlus className="h-4 w-4 animate-pulse" />
                ) : (
                  <Upload className="h-4 w-4 text-[var(--primary)]" />
                )}
                <span>{uploading ? 'Uploading...' : 'Upload Cover Photo'}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  disabled={uploading}
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    setUploading(true);
                    try {
                      const asset = await uploadMediaFile(file, { fileName: file.name });
                      const uri = asset.remoteUrl || '';
                      if (uri) {
                        setCoverImageUri(uri);
                        setTemplate('CUSTOM_IMAGE');
                      }
                    } finally {
                      setUploading(false);
                    }
                  }}
                />
              </label>

              {coverImageUri && (
                <button
                  type="button"
                  onClick={() => setCoverImageUri(null)}
                  className="w-full rounded-xl border border-[var(--error)]/30 py-1.5 text-[11px] font-semibold text-[var(--error)] hover:bg-[var(--error)]/10"
                >
                  Clear Cover Photo
                </button>
              )}
            </div>
          </div>

          {/* RIGHT: Cover Controls */}
          <div className="flex flex-col justify-between gap-4 md:col-span-8">
            <div className="space-y-4">
              {/* Cover Style */}
              <div>
                <label className="text-xs font-semibold text-[var(--text-muted)]">Cover Style</label>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {COVER_TEMPLATES.map((t) => (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => {
                        setTemplate(t.key);
                        setCoverImageUri(null);
                      }}
                      className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                        template === t.key
                          ? 'border-[var(--primary)] bg-[var(--soft-surface)] text-[var(--primary)]'
                          : 'border-[var(--border)] text-[var(--text-muted)] hover:border-[var(--primary)]/50'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Cover Palette */}
              <div>
                <label className="text-xs font-semibold text-[var(--text-muted)]">
                  Cover Palette
                </label>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {COVER_PALETTE.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => {
                        setBgHex(hex);
                        setCoverImageUri(null);
                      }}
                      className={`flex h-8 w-8 items-center justify-center rounded-full border-2 transition ${
                        bgHex.toUpperCase() === hex.toUpperCase() && !coverImageUri
                          ? 'scale-105 border-[var(--primary)]'
                          : 'border-transparent'
                      }`}
                      style={{ backgroundColor: hex }}
                    >
                      {bgHex.toUpperCase() === hex.toUpperCase() && !coverImageUri && (
                        <Check className="h-3.5 w-3.5 text-white" />
                      )}
                    </button>
                  ))}
                </div>
              </div>

              {/* Title Text Color */}
              <div>
                <label className="text-xs font-semibold text-[var(--text-muted)]">
                  Title Text Color
                </label>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {TITLE_TEXT_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setTitleHex(hex)}
                      className={`flex h-8 w-8 items-center justify-center rounded-full border-2 text-[11px] font-bold transition ${
                        titleHex.toUpperCase() === hex.toUpperCase()
                          ? 'border-[var(--primary)] ring-2 ring-[var(--primary)]/30'
                          : 'border-[var(--border)]'
                      }`}
                      style={{ backgroundColor: hex, color: hex === '#252B26' ? '#FFF' : '#252B26' }}
                    >
                      Aa
                    </button>
                  ))}
                </div>
              </div>

              {/* Default Scenes (8 scenes) */}
              <div>
                <label className="text-xs font-semibold text-[var(--text-muted)]">
                  Default Scenes (8 scenes)
                </label>
                <div className="mt-1.5 grid grid-cols-4 gap-2">
                  {DEFAULT_PLATES.map((plate) => (
                    <button
                      key={plate.id}
                      type="button"
                      onClick={() => {
                        setCoverImageUri(plate.drawableRef);
                        setTemplate('CUSTOM_IMAGE');
                      }}
                      className={`overflow-hidden rounded-xl border-2 text-left transition ${
                        coverImageUri === plate.drawableRef
                          ? 'border-[var(--primary)]'
                          : 'border-transparent hover:border-[var(--primary)]/40'
                      }`}
                    >
                      <img src={plate.url} alt={plate.label} className="h-14 w-full object-cover" />
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2.5 border-t border-[var(--border)] pt-3">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-[var(--border)] px-4 py-2 text-xs font-semibold hover:bg-[var(--soft-surface)]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onSave({
                    coverTemplate: template,
                    coverColorHex: encodeCoverColorHex(bgHex, titleHex),
                    coverImageUri,
                  });
                  onClose();
                }}
                className="rounded-xl bg-[#596B58] px-5 py-2 text-xs font-semibold text-white hover:bg-[#495948]"
              >
                Apply Cover
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
