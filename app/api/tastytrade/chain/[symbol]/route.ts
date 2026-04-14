import { NextRequest, NextResponse } from 'next/server';
import { getOptionChainNested } from '@/lib/tastytrade-client';

export async function GET(
  _request: NextRequest,
  { params }: { params: { symbol: string } }
) {
  const { symbol } = params;

  try {
    const chain = await getOptionChainNested(symbol);
    return NextResponse.json(
      { data: chain },
      { headers: { 'Cache-Control': 'private, max-age=30' } }
    );
  } catch (err: any) {
    const status = err.message?.includes('Unauthorized') ? 401 : 500;
    return NextResponse.json({ error: err.message }, { status });
  }
}
