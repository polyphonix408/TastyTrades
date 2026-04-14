import { NextRequest, NextResponse } from 'next/server';
import { searchSymbols } from '@/lib/tastytrade-client';

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get('q');
  if (!q) {
    return NextResponse.json({ error: 'q parameter required' }, { status: 400 });
  }

  try {
    const results = await searchSymbols(q);
    return NextResponse.json({ data: results });
  } catch (err: any) {
    const status = err.message?.includes('Unauthorized') ? 401 : 500;
    return NextResponse.json({ error: err.message }, { status });
  }
}
