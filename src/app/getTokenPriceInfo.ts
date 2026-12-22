import { LUNAR_CRUSH_API_KEY } from '../common/constants/env';
import { TokenPrice } from '../common/types/tokenPrice';
import { ensureError, logError } from '../common/utils/error-utils';

const REVALIDATE_SECONDS = 10 * 60;
const FAILURE_REPORT_INTERVAL_MS = 10 * 60 * 1000;

let lastFailureReportedAt: number | undefined;

// throttled per server instance, a rate-limited key would otherwise report on every request
export function reportLunarCrushPriceFailure(
  request: string,
  failure: { status?: number; reason?: string }
) {
  const now = Date.now();
  if (
    lastFailureReportedAt !== undefined &&
    now - lastFailureReportedAt < FAILURE_REPORT_INTERVAL_MS
  ) {
    return;
  }
  lastFailureReportedAt = now;
  const detail = [failure.status, failure.reason].filter(Boolean).join(' ') || 'no price returned';
  logError(new Error(`Lunar Crush price request failed: ${detail}`), 'getLunarCrushPrice', {
    request,
    ...failure,
  });
}

export async function fetchLunarCrushJson(path: string): Promise<any> {
  try {
    const response = await fetch(`https://lunarcrush.com/api4/public/coins/${path}`, {
      cache: 'default',
      next: { revalidate: REVALIDATE_SECONDS },
      headers: {
        Authorization: `Bearer ${LUNAR_CRUSH_API_KEY}`,
      },
    });
    if (!response.ok) {
      const body = await response.json().catch(() => undefined);
      reportLunarCrushPriceFailure(path, { status: response.status, reason: body?.error });
      return undefined;
    }
    const data = await response.json();
    if (data?.error) {
      reportLunarCrushPriceFailure(path, { status: response.status, reason: data.error });
      return undefined;
    }
    return data;
  } catch (error) {
    reportLunarCrushPriceFailure(path, { reason: ensureError(error).message });
    return undefined;
  }
}

async function getCurrentPrice(coin: string): Promise<number> {
  const data = await fetchLunarCrushJson(`${coin}/v1`);
  return data?.data?.price || 0;
}

export const getCurrentBtcPrice = (): Promise<number> => getCurrentPrice('btc');

export const getCurrentStxPrice = (): Promise<number> => getCurrentPrice('830');

export async function getTokenPrice(): Promise<TokenPrice> {
  const btcPrice = await getCurrentBtcPrice();
  const stxPrice = await getCurrentStxPrice();

  const tokenPrice = {
    btcPrice,
    stxPrice,
  };

  return tokenPrice;
}
