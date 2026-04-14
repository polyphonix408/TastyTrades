import { NextRequest, NextResponse } from 'next/server';
import { getMarketMetrics } from '@/lib/tastytrade-client';

export async function GET(request: NextRequest) {
  const symbols = request.nextUrl.searchParams.get('symbols');
  if (!symbols) {
    return NextResponse.json({ error: 'symbols parameter required' }, { status: 400 });
  }

  try {
    const metrics = await getMarketMetrics(symbols.split(',').map(s => s.trim()));
    return NextResponse.json(
      { data: metrics },
      { headers: { 'Cache-Control': 'private, max-age=5' } }
    );
  } catch (err: any) {
    const status = err.message?.includes('Unauthorized') ? 401 : 500;
    return NextResponse.json({ error: err.message }, { status });
  }
}
