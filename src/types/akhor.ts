export type BookStatus = 'DRAFT' | 'ONGOING' | 'COMPLETED' | string;
export type ImageSize = 'SMALL' | 'MEDIUM' | 'FULL';
export type BlockAlignment = 'LEFT' | 'CENTER' | 'RIGHT' | 'JUSTIFY';

export interface AkhorUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoUrl: string | null;
  authorDisplayName: string;
  lockModeEnabled: boolean;
  lockPinHash?: string | null;
  webAccessEnabled?: boolean;
}

export interface UserPreferences {
  appThemeMode?: 'SYSTEM' | 'LIGHT' | 'DARK' | string;
  readingTheme?: 'LIGHT' | 'SEPIA' | 'DARK' | string;
  readingFont?: string;
  readingFontSize?: number;
  readingLineHeight?: 'COMPACT' | 'NORMAL' | 'RELAXED' | string;
  readingLineSpacingSp?: number;
  readingWidth?: 'NARROW' | 'COMFORTABLE' | 'WIDE' | string;
  librarySort?: string;
  libraryViewMode?: 'GRID' | 'LIST' | string;
  updatedAt?: number;
}

export interface Book {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  genre: string;
  bookType: string;
  coverTemplate: string;
  coverColorHex: string;
  coverImageUri?: string | null;
  authorName: string;
  status: BookStatus;
  lastReadChapterId?: string | null;
  lastReadProgress: number;
  lastEditedChapterId?: string | null;
  isLocked: boolean;
  version: number;
  isDeleted?: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface RichBlock {
  id: string;
  type: 'PARAGRAPH' | 'HEADING' | 'QUOTE' | 'BULLET' | 'NUMBERED' | 'DIVIDER' | 'IMAGE' | string;
  text?: string;
  level?: number;
  alignment?: BlockAlignment;
  lineHeight?: string | null;
  spaceBefore?: string | null;
  spaceAfter?: string | null;
  tiptapContent?: Record<string, unknown>[] | null;
  imageUri?: string;
  caption?: string | null;
  imageCaption?: string | null;
  imageSize?: ImageSize;
  imageAlignment?: BlockAlignment;
  wrapMode?: 'BREAK' | 'WRAP_LEFT' | 'WRAP_RIGHT' | 'INLINE';
  customWidthPx?: number | null;
}

export interface Chapter {
  id: string;
  bookId: string;
  title: string;
  chapterNumber: number;
  contentJson: RichBlock[] | string;
  wordCount: number;
  characterCount: number;
  isRead: boolean;
  version: number;
  isDeleted?: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface WritingEntry {
  id: string;
  title: string;
  contentJson: RichBlock[] | string;
  entryType: string;
  sortOrder: number;
  wordCount: number;
  version: number;
  isDeleted?: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface ImageAsset {
  id: string;
  bookId?: string | null;
  chapterId?: string | null;
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  storageKey?: string | null;
  remoteUrl?: string | null;
  isDeleted?: boolean;
  version: number;
  createdAt: number;
  updatedAt: number;
}

export interface SyncPullResponse {
  serverTime: number;
  books: Book[];
  chapters: Chapter[];
  writingEntries?: WritingEntry[];
  entries?: WritingEntry[];
  imageAssets: ImageAsset[];
  preferences?: UserPreferences | null;
}

export interface SessionResponse {
  user: AkhorUser;
  preferences: UserPreferences;
  serverTime: number;
}
