import { NextResponse } from 'next/server';
import { upsertLocalShare } from '@/lib/shareStore';

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      bookId?: string;
      book?: unknown;
      chapters?: unknown[];
    };
    if (!body?.bookId || !body?.book) {
      return NextResponse.json({ error: 'INVALID_SHARE_PAYLOAD' }, { status: 400 });
    }
    const shareToken = upsertLocalShare(
      String(body.bookId),
      body.book,
      Array.isArray(body.chapters) ? body.chapters : [],
    );
    return NextResponse.json({ shareToken });
  } catch (err) {
    return NextResponse.json(
      { error: 'SHARE_SAVE_FAILED', message: err instanceof Error ? err.message : 'Unknown error' },
      { status: 500 },
    );
  }
}
