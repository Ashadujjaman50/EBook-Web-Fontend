import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export interface StoredShareEntry {
  shareToken: string;
  bookId: string;
  book: unknown;
  chapters: unknown[];
  updatedAt: number;
}

interface ShareStoreData {
  byToken: Record<string, StoredShareEntry>;
  byBookId: Record<string, string>;
}

function getStorePath(): string {
  const dir = path.join(process.cwd(), '.data');
  try {
    fs.mkdirSync(dir, { recursive: true });
    return path.join(dir, 'akhor-shares.json');
  } catch {
    return path.join(os.tmpdir(), 'akhor-shares.json');
  }
}

function readStore(): ShareStoreData {
  const filePath = getStorePath();
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw) as ShareStoreData;
    return {
      byToken: parsed.byToken || {},
      byBookId: parsed.byBookId || {},
    };
  } catch {
    return { byToken: {}, byBookId: {} };
  }
}

function writeStore(data: ShareStoreData) {
  const filePath = getStorePath();
  fs.writeFileSync(filePath, JSON.stringify(data), 'utf8');
}

export function upsertLocalShare(bookId: string, book: unknown, chapters: unknown[]): string {
  const store = readStore();
  const existingToken = store.byBookId[bookId];
  const shareToken = existingToken || crypto.randomBytes(9).toString('base64url');
  store.byBookId[bookId] = shareToken;
  store.byToken[shareToken] = {
    shareToken,
    bookId,
    book,
    chapters,
    updatedAt: Date.now(),
  };
  writeStore(store);
  return shareToken;
}

export function getLocalShare(token: string): StoredShareEntry | null {
  const store = readStore();
  return store.byToken[token] || null;
}
