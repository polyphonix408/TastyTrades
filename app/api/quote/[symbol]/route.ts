import { NextRequest, NextResponse } from 'next/server';

export async function GET(
  _request: NextRequest,
  { params }: { params: { symbol: string } }
) {
  const { symbol } = params;

  try {
    const res = await fetch(
      `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=1d`,
      { headers: { 'User-Agent': 'OptionsLab/1.0' } }
    );

    if (!res.ok) {
      return NextResponse.json({ error: 'Quote not found' }, { status: 404 });
    }

    const json = await res.json();
    const meta = json.chart?.result?.[0]?.meta;

    if (!meta) {
      return NextResponse.json({ error: 'No data' }, { status: 404 });
    }

    return NextResponse.json({
      data: {
        symbol: meta.symbol,
        price: meta.regularMarketPrice,
        previousClose: meta.chartPreviousClose,
        dayHigh: meta.regularMarketDayHigh,
        dayLow: meta.regularMarketDayLow,
        volume: meta.regularMarketVolume,
        name: meta.longName || meta.shortName || symbol,
      },
    }, {
      headers: { 'Cache-Control': 'private, max-age=10' },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
