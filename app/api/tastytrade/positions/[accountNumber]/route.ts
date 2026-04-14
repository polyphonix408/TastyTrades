import { NextRequest, NextResponse } from 'next/server';
import { getPositions } from '@/lib/tastytrade-client';

export async function GET(
  _request: NextRequest,
  { params }: { params: { accountNumber: string } }
) {
  try {
    const positions = await getPositions(params.accountNumber);
    return NextResponse.json({ data: positions });
  } catch (err: any) {
    const status = err.message?.includes('Unauthorized') ? 401 : 500;
    return NextResponse.json({ error: err.message }, { status });
  }
}
