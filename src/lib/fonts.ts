export interface AkhorFontOption {
  key: string;
  label: string;
  cssFamily: string;
}

export const AKHOR_FONT_OPTIONS: AkhorFontOption[] = [
  {
    key: 'NOTO_SERIF_BENGALI',
    label: 'Noto Serif Bengali',
    cssFamily: "var(--font-noto-serif), 'Noto Serif Bengali', serif",
  },
  {
    key: 'NOTO_SANS_BENGALI',
    label: 'Noto Sans Bengali',
    cssFamily: "var(--font-noto-sans), 'Noto Sans Bengali', sans-serif",
  },
  {
    key: 'HIND_SILIGURI',
    label: 'Hind Siliguri',
    cssFamily: "var(--font-hind), 'Hind Siliguri', sans-serif",
  },
  {
    key: 'LORA_SERIF',
    label: 'Literary Serif (Lora)',
    cssFamily: "var(--font-lora), 'Lora', Georgia, serif",
  },
  {
    key: 'PLUS_JAKARTA_SANS',
    label: 'Clean Sans (Jakarta)',
    cssFamily: "var(--font-jakarta), 'Plus Jakarta Sans', sans-serif",
  },
  {
    key: 'SYSTEM',
    label: 'System Font',
    cssFamily: 'system-ui, -apple-system, sans-serif',
  },
];

export function resolveFontFamilyCss(fontKey?: string | null): string {
  const match = AKHOR_FONT_OPTIONS.find((f) => f.key === fontKey);
  return match ? match.cssFamily : AKHOR_FONT_OPTIONS[0].cssFamily;
}
