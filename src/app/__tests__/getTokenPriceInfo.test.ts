import { logError } from '@/common/utils/error-utils';

import { getCurrentStxPrice } from '../getTokenPriceInfo';

jest.mock('@/common/utils/error-utils', () => ({
  ...jest.requireActual('@/common/utils/error-utils'),
  logError: jest.fn(),
}));

jest.mock('@/common/constants/env', () => ({ LUNAR_CRUSH_API_KEY: 'test-key' }));

const TEN_MINUTES_MS = 10 * 60 * 1000;
let now = Date.UTC(2026, 11, 1);

const rateLimited = () =>
  ({
    ok: false,
    status: 429,
    json: async () => ({ error: 'Rate limit exceeded (minute)' }),
  }) as Response;

beforeEach(() => {
  now += TEN_MINUTES_MS;
  jest.spyOn(Date, 'now').mockImplementation(() => now);
  jest.mocked(logError).mockClear();
});
afterEach(() => jest.restoreAllMocks());

test('returns the price without reporting when the request succeeds', async () => {
  jest.spyOn(globalThis, 'fetch').mockResolvedValue({
    ok: true,
    status: 200,
    json: async () => ({ data: { price: 0.42 } }),
  } as Response);
  expect(await getCurrentStxPrice()).toBe(0.42);
  expect(logError).not.toHaveBeenCalled();
});

test('reports the status and reason of a rejected request once per interval', async () => {
  jest.spyOn(globalThis, 'fetch').mockImplementation(async () => rateLimited());
  expect(await getCurrentStxPrice()).toBe(0);
  expect(await getCurrentStxPrice()).toBe(0);
  expect(logError).toHaveBeenCalledTimes(1);
  expect(logError).toHaveBeenCalledWith(
    expect.objectContaining({
      message: 'Lunar Crush price request failed: 429 Rate limit exceeded (minute)',
    }),
    'getLunarCrushPrice',
    { request: '830/v1', status: 429, reason: 'Rate limit exceeded (minute)' }
  );

  now += TEN_MINUTES_MS;
  await getCurrentStxPrice();
  expect(logError).toHaveBeenCalledTimes(2);
});

test('reports an error body that arrives with a 200 status', async () => {
  jest.spyOn(globalThis, 'fetch').mockResolvedValue({
    ok: true,
    status: 200,
    json: async () => ({ error: 'Invalid token' }),
  } as Response);
  expect(await getCurrentStxPrice()).toBe(0);
  expect(logError).toHaveBeenCalledWith(expect.any(Error), 'getLunarCrushPrice', {
    request: '830/v1',
    status: 200,
    reason: 'Invalid token',
  });
});

test('returns 0 and reports when the request cannot be made', async () => {
  jest.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline'));
  expect(await getCurrentStxPrice()).toBe(0);
  expect(logError).toHaveBeenCalledWith(expect.any(Error), 'getLunarCrushPrice', {
    request: '830/v1',
    reason: 'offline',
  });
});

test('reports a successful response whose body cannot be read', async () => {
  jest.spyOn(globalThis, 'fetch').mockResolvedValue({
    ok: true,
    status: 200,
    json: async () => {
      throw new SyntaxError('Unexpected token <');
    },
  } as unknown as Response);
  expect(await getCurrentStxPrice()).toBe(0);
  expect(logError).toHaveBeenCalledWith(expect.any(Error), 'getLunarCrushPrice', {
    request: '830/v1',
    reason: 'Unexpected token <',
  });
});

test('keeps the status of a rejected request whose body is not json', async () => {
  jest.spyOn(globalThis, 'fetch').mockResolvedValue({
    ok: false,
    status: 403,
    json: async () => {
      throw new SyntaxError('Unexpected token <');
    },
  } as unknown as Response);
  expect(await getCurrentStxPrice()).toBe(0);
  expect(logError).toHaveBeenCalledWith(
    expect.objectContaining({ message: 'Lunar Crush price request failed: 403' }),
    'getLunarCrushPrice',
    { request: '830/v1', status: 403, reason: undefined }
  );
});
