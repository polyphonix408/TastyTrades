import { NextRequest, NextResponse } from 'next/server';
import { getBalance } from '@/lib/tastytrade-client';

export async function GET(
  _request: NextRequest,
  { params }: { params: { accountNumber: string } }
) {
  try {
    const balance = await getBalance(params.accountNumber);
    return NextResponse.json({ data: balance });
  } catch (err: any) {
    const status = err.message?.includes('Unauthorized') ? 401 : 500;
    return NextResponse.json({ error: err.message }, { status });
  }
}
