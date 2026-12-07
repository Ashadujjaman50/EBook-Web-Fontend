import { NextResponse } from 'next/server';
import { getLocalShare } from '@/lib/shareStore';

export async function GET(
  _req: Request,
  context: { params: Promise<{ token: string }> },
) {
  const { token } = await context.params;
  const entry = getLocalShare(token);
  if (!entry) {
    return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
  }
  return NextResponse.json({ book: entry.book, chapters: entry.chapters });
}
