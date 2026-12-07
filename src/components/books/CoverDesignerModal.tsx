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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <h3 className="serif-font text-lg font-bold">Design Book Cover</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--soft-surface)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Live Cover Preview */}
        <div className="mt-4 flex justify-center">
          <BookCoverCard
            title={title || 'Your Story Title'}
            subtitle={subtitle}
            authorName={authorName}
            coverTemplate={template}
            coverColorHex={encodeCoverColorHex(bgHex, titleHex)}
            coverImageUri={coverImageUri}
            className="h-56 w-40"
          />
        </div>

        <div className="mt-5 space-y-4">
          {/* Cover Style */}
          <div>
            <label className="text-xs font-semibold text-[var(--text-muted)]">Cover Style</label>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {COVER_TEMPLATES.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setTemplate(t.key)}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                    template === t.key
                      ? 'border-[var(--primary)] bg-[var(--soft-surface)] text-[var(--primary)]'
                      : 'border-[var(--border)]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Cover Palette */}
          <div>
            <label className="text-xs font-semibold text-[var(--text-muted)]">Cover Palette</label>
            <div className="mt-2 flex flex-wrap gap-2">
              {COVER_PALETTE.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => {
                    setBgHex(hex);
                    setCoverImageUri(null);
                  }}
                  className={`flex h-9 w-9 items-center justify-center rounded-full border-2 transition ${
                    bgHex.toUpperCase() === hex.toUpperCase() && !coverImageUri
                      ? 'border-[var(--primary)] scale-105'
                      : 'border-transparent'
                  }`}
                  style={{ backgroundColor: hex }}
                >
                  {bgHex.toUpperCase() === hex.toUpperCase() && !coverImageUri && (
                    <Check className="h-4 w-4 text-white" />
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
            <div className="mt-2 flex flex-wrap gap-2">
              {TITLE_TEXT_COLORS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setTitleHex(hex)}
                  className={`flex h-9 w-9 items-center justify-center rounded-full border-2 text-xs font-bold ${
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

          {/* Default Scenes (8 scenes - NO Upload folder) */}
          <div>
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-[var(--text-muted)]">
                Default Scenes (8 scenes)
              </label>
              {coverImageUri && (
                <button
                  type="button"
                  onClick={() => setCoverImageUri(null)}
                  className="text-[11px] font-semibold text-[var(--error)] hover:underline"
                >
                  Clear Cover Photo
                </button>
              )}
            </div>
            <div className="mt-2 grid grid-cols-4 gap-2">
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
                      : 'border-transparent'
                  }`}
                >
                  <img src={plate.url} alt={plate.label} className="h-16 w-full object-cover" />
                </button>
              ))}
            </div>
          </div>

          {/* Upload Cover Photo */}
          <label className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--elevated)] px-4 py-2.5 text-xs font-semibold hover:bg-[var(--soft-surface)]">
            {uploading ? <ImagePlus className="h-4 w-4 animate-pulse" /> : <Upload className="h-4 w-4" />}
            <span>{uploading ? 'Uploading Cover Photo...' : 'Upload Cover Photo'}</span>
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
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[var(--border)] px-4 py-2 text-xs font-semibold"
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
            className="rounded-xl bg-[var(--primary)] px-5 py-2 text-xs font-semibold text-[var(--surface)]"
          >
            Apply Cover
          </button>
        </div>
      </div>
    </div>
  );
}
