import { NextRequest } from 'next/server';

import { fetchLunarCrushJson } from '../getTokenPriceInfo';

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const blockBurnTime = searchParams.get('blockBurnTime');

  if (!blockBurnTime || blockBurnTime === 'current') {
    const data = await fetchLunarCrushJson('stx/v1');
    return Response.json({ price: data?.data?.price || 0 });
  }

  const to = new Date(blockBurnTime);
  const from = new Date(blockBurnTime);
  from.setDate(from.getDate() - 1);
  const data = await fetchLunarCrushJson(
    `stx/time-series/v2?bucket=day&interval=1d&start=${from.getTime() / 1000}&end=${
      to.getTime() / 1000
    }`
  );

  return Response.json({ price: data?.data?.[0]?.open || 0 });
}
