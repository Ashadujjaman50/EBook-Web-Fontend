export const BOOK_TYPES = [
  { key: 'NOVEL', label: 'Novel' },
  { key: 'SHORT_STORY', label: 'Short Story' },
  { key: 'STORY_COLLECTION', label: 'Collection of Stories' },
  { key: 'POETRY', label: 'Poetry' },
  { key: 'PERSONAL_JOURNAL', label: 'Personal Journal' },
  { key: 'DIARY', label: 'Diary' },
  { key: 'CUSTOM', label: 'Custom' },
] as const;

export const BOOK_GENRES = [
  { key: 'ROMANCE', label: 'Romance' },
  { key: 'THRILLER', label: 'Thriller' },
  { key: 'MYSTERY', label: 'Mystery' },
  { key: 'FANTASY', label: 'Fantasy' },
  { key: 'HORROR', label: 'Horror' },
  { key: 'SCI_FI', label: 'Science Fiction' },
  { key: 'DRAMA', label: 'Drama' },
  { key: 'HISTORICAL_FICTION', label: 'Historical Fiction' },
  { key: 'ADVENTURE', label: 'Adventure' },
  { key: 'LITERARY_FICTION', label: 'Literary Fiction' },
  { key: 'BIOGRAPHY', label: 'Biography' },
  { key: 'PERSONAL', label: 'Personal' },
  { key: 'OTHER', label: 'Other' },
] as const;

export const BOOK_STATUSES = [
  { key: 'DRAFT', label: 'Draft' },
  { key: 'IN_PROGRESS', label: 'In Progress' },
  { key: 'COMPLETED', label: 'Completed' },
  { key: 'ARCHIVED', label: 'Archived' },
] as const;

export const COVER_TEMPLATES = [
  { key: 'CLASSIC_SPINE', label: 'Classic Spine' },
  { key: 'EDITORIAL_FRAME', label: 'Editorial Frame' },
  { key: 'BOTANICAL_PRINT', label: 'Botanical Art' },
  { key: 'MINIMAL_TYPE', label: 'Minimal Type' },
  { key: 'DUOTONE_ARCH', label: 'Duotone Arch' },
  { key: 'CLASSIC_ARCH', label: 'Classic Arch' },
] as const;

export const COVER_PALETTE = [
  '#596B58', // Signature Sage
  '#3F5443', // Deep Forest Moss
  '#6D8470', // Eucalyptus Leaf
  '#4B645A', // Pine Slate
  '#8B6F52', // Warm Cedar Bark
  '#A67C52', // Sandalwood Ochre
  '#9E5A58', // Terracotta Rose
  '#5E574E', // Linen Umber
  '#4E6163', // River Pebble
  '#2E3C33', // Midnight Forest
];

export const TITLE_TEXT_COLORS = [
  '#FFFDF9',
  '#FFFFFF',
  '#E5E7EB',
  '#F4D58D',
  '#FFE066',
  '#FF9F68',
  '#F2C6C2',
  '#E86A58',
  '#DCE5D8',
  '#252B26',
];

export function parseCoverColors(coverColorHex?: string | null): {
  bgHex: string;
  titleHex: string;
} {
  const parts = String(coverColorHex || '#596B58|#FFFDF9').split('|');
  return {
    bgHex: parts[0] || '#596B58',
    titleHex: parts[1] || '#FFFDF9',
  };
}

export function encodeCoverColorHex(bgHex: string, titleHex: string): string {
  return `${bgHex}|${titleHex}`;
}
