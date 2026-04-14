import { NextResponse } from 'next/server';
import { checkConnection, getAccounts } from '@/lib/tastytrade-client';

export async function GET() {
  try {
    const [user, accounts] = await Promise.all([
      checkConnection(),
      getAccounts(),
    ]);
    return NextResponse.json({ user, accounts });
  } catch (err: any) {
    const status = err.message?.includes('must be set') ? 503 : 401;
    return NextResponse.json({ error: err.message }, { status });
  }
}
