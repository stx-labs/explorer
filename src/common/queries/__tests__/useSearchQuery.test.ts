import { getNameInfo } from 'bns-v2-sdk';

import { Network, NetworkModes } from '../../types/network';
import { FoundResult, SearchResultType } from '../../types/search-results';
import { getSearchEntityUrl, normalizeRecentResult, searchEntities } from '../useSearchQuery';

jest.mock('bns-v2-sdk', () => ({ getNameInfo: jest.fn() }));
jest.mock('../../utils/error-utils', () => ({ logError: jest.fn() }));
const mockGetNameInfo = getNameInfo as jest.MockedFunction<typeof getNameInfo>;

const HASH = 'ab'.repeat(32);
const TX_ID = `0x${HASH}`;
const CONTRACT_ID = 'SP2C2YFP12AJZB4MABJBAJ55XECVS7E4PMMZ89YZR.arkadiko-token';
const ADDRESS = 'SP2C2YFP12AJZB4MABJBAJ55XECVS7E4PMMZ89YZR';

const network: Network = {
  label: 'mainnet',
  url: 'https://api.hiro.so',
  btcBlockBaseUrl: '',
  btcTxBaseUrl: '',
  btcAddressBaseUrl: '',
  networkId: 1,
  mode: NetworkModes.Mainnet,
};

const txSummary = {
  tx_id: TX_ID,
  type: 'contract_call',
  status: 'success',
  contract_call: { contract_id: CONTRACT_ID, function_name: 'transfer' },
};
const contractSummary = { contract_id: CONTRACT_ID, tx_id: TX_ID, clarity_version: 2 };
const tokenSummary = {
  asset_identifier: `${CONTRACT_ID}::diko`,
  asset_type: 'ft',
  contract_id: CONTRACT_ID,
  asset_name: 'diko',
};

const ok = (data: unknown) => ({ data, error: undefined, response: { status: 200 } });
const fail = (status: number) => ({
  data: undefined,
  error: { error: 'failed' },
  response: { status },
});

/** An API client whose GET answers search and tx lookups from the given responses. */
function mockClient(responses: { search?: unknown; tx?: unknown }) {
  return {
    GET: jest.fn(async (path: string) => {
      if (path === '/extended/v3/search') return responses.search ?? ok({ results: [] });
      if (path === '/extended/v3/transactions/{tx_id}') return responses.tx ?? fail(404);
      throw new Error(`unexpected path ${path}`);
    }),
  } as any;
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe('searchEntities', () => {
  test('queries v3 search with the term and maps every result type in rank order', async () => {
    const client = mockClient({
      search: ok({
        results: [
          { type: 'block', result: { hash: '0xblock', height: 900000 } },
          { type: 'bitcoin_block', result: { hash: '0xbtc', height: 900000 } },
          { type: 'transaction', result: txSummary },
          { type: 'address', result: { principal: ADDRESS } },
          { type: 'smart_contract', result: contractSummary },
          { type: 'token', result: tokenSummary },
        ],
      }),
    });

    const results = await searchEntities(client, NetworkModes.Mainnet, '900000');

    expect(client.GET).toHaveBeenCalledWith('/extended/v3/search', {
      params: { query: { q: '900000' } },
    });
    expect(results.map(r => r.result)).toEqual([
      {
        entity_type: SearchResultType.BlockHash,
        entity_id: '0xblock',
        block_data: { height: 900000 },
      },
      { entity_type: SearchResultType.BitcoinBlock, entity_id: '0xbtc', height: 900000 },
      { entity_type: SearchResultType.TxId, entity_id: TX_ID, tx: txSummary },
      { entity_type: SearchResultType.StandardAddress, entity_id: ADDRESS },
      {
        entity_type: SearchResultType.ContractAddress,
        entity_id: CONTRACT_ID,
        contract: contractSummary,
      },
      {
        entity_type: SearchResultType.Token,
        entity_id: `${CONTRACT_ID}::diko`,
        token: tokenSummary,
      },
    ]);
  });

  test('treats a term the API rejects as no results', async () => {
    const client = mockClient({ search: fail(400) });
    await expect(searchEntities(client, NetworkModes.Mainnet, 'ab')).resolves.toEqual([]);
  });

  test('surfaces other API failures', async () => {
    const client = mockClient({ search: fail(500) });
    await expect(searchEntities(client, NetworkModes.Mainnet, 'arkadiko')).rejects.toThrow();
  });

  test('finds a pending transaction by its full hash, which v3 search does not cover', async () => {
    const client = mockClient({ tx: ok({ tx_id: TX_ID, status: 'pending' }) });

    const results = await searchEntities(client, NetworkModes.Mainnet, HASH);

    expect(client.GET).toHaveBeenCalledWith('/extended/v3/transactions/{tx_id}', {
      params: { path: { tx_id: TX_ID } },
    });
    expect(results).toEqual([
      {
        found: true,
        result: {
          entity_type: SearchResultType.MempoolTxId,
          entity_id: TX_ID,
          status: 'pending',
        },
      },
    ]);
  });

  test('preserves dropped status for non-mined transactions returned by the fallback', async () => {
    const client = mockClient({ tx: ok({ tx_id: TX_ID, status: 'dropped_replace_by_fee' }) });

    const results = await searchEntities(client, NetworkModes.Mainnet, HASH);

    expect(results).toEqual([
      {
        found: true,
        result: {
          entity_type: SearchResultType.MempoolTxId,
          entity_id: TX_ID,
          status: 'dropped_replace_by_fee',
        },
      },
    ]);
  });

  test('puts a mined transaction found by the fallback ahead of other hash matches', async () => {
    const client = mockClient({
      search: ok({ results: [{ type: 'block', result: { hash: TX_ID, height: 5 } }] }),
      tx: ok({ tx_id: TX_ID, status: 'success', block: { height: 5 } }),
    });

    const results = await searchEntities(client, NetworkModes.Mainnet, TX_ID);

    expect(results.map(r => r.result.entity_type)).toEqual([
      SearchResultType.TxId,
      SearchResultType.BlockHash,
    ]);
  });

  test('skips the transaction lookup when search already found the transaction', async () => {
    const client = mockClient({
      search: ok({ results: [{ type: 'transaction', result: txSummary }] }),
    });

    await searchEntities(client, NetworkModes.Mainnet, TX_ID);

    expect(client.GET).toHaveBeenCalledTimes(1);
  });

  test('skips the transaction lookup for partial hashes', async () => {
    const client = mockClient({});

    await searchEntities(client, NetworkModes.Mainnet, '0xabababab');

    expect(client.GET).toHaveBeenCalledTimes(1);
  });

  test('returns no results when the full hash is unknown', async () => {
    const client = mockClient({});
    await expect(searchEntities(client, NetworkModes.Mainnet, HASH)).resolves.toEqual([]);
  });

  test('keeps block results when the optional transaction lookup fails', async () => {
    const client = {
      GET: jest.fn(async (path: string) => {
        if (path === '/extended/v3/search') {
          return ok({ results: [{ type: 'block', result: { hash: TX_ID, height: 5 } }] });
        }
        if (path === '/extended/v3/transactions/{tx_id}') {
          throw new Error('network error');
        }
        throw new Error(`unexpected path ${path}`);
      }),
    } as any;

    const results = await searchEntities(client, NetworkModes.Mainnet, TX_ID);
    expect(results).toEqual([
      {
        found: true,
        result: {
          entity_type: SearchResultType.BlockHash,
          entity_id: TX_ID,
          block_data: { height: 5 },
        },
      },
    ]);
  });

  test('propagates transaction lookup failure when search returned no results', async () => {
    const client = {
      GET: jest.fn(async (path: string) => {
        if (path === '/extended/v3/search') return ok({ results: [] });
        if (path === '/extended/v3/transactions/{tx_id}') throw new Error('network error');
        throw new Error(`unexpected path ${path}`);
      }),
    } as any;

    await expect(searchEntities(client, NetworkModes.Mainnet, HASH)).rejects.toThrow(
      'network error'
    );
  });

  test('propagates non-404 transaction lookup HTTP errors when search returned no results', async () => {
    const client = mockClient({ tx: fail(500) });
    await expect(searchEntities(client, NetworkModes.Mainnet, HASH)).rejects.toThrow(
      'Transaction lookup failed (500)'
    );
  });

  test('resolves BNS names through the BNS SDK instead of the API', async () => {
    mockGetNameInfo.mockResolvedValue({ owner: ADDRESS } as any);
    const client = mockClient({});

    const results = await searchEntities(client, NetworkModes.Mainnet, 'satoshi.btc');

    expect(client.GET).not.toHaveBeenCalled();
    expect(results).toEqual([
      {
        found: true,
        result: {
          entity_type: SearchResultType.BnsAddress,
          entity_id: ADDRESS,
          display_name: 'satoshi.btc',
        },
      },
    ]);
  });

  test('returns no results for an unregistered BNS name', async () => {
    mockGetNameInfo.mockRejectedValue(new Error('not found'));
    await expect(
      searchEntities(mockClient({}), NetworkModes.Mainnet, 'nobody.btc')
    ).resolves.toEqual([]);
  });
});

describe('normalizeRecentResult', () => {
  test('keeps current results unchanged', () => {
    const result: FoundResult = {
      found: true,
      result: { entity_type: SearchResultType.TxId, entity_id: TX_ID, tx: txSummary as any },
    };
    expect(normalizeRecentResult(result)).toEqual(result);
  });

  test('drops the v1 payload of a transaction saved by an older release', () => {
    const legacy = {
      found: true,
      result: {
        entity_type: 'tx_id',
        entity_id: TX_ID,
        metadata: { tx_type: 'token_transfer', tx_status: 'success' },
      },
    };
    expect(normalizeRecentResult(legacy)).toEqual({
      found: true,
      result: { entity_type: SearchResultType.TxId, entity_id: TX_ID },
    });
  });

  test('drops the v1 payload of a contract saved by an older release', () => {
    const legacy = {
      found: true,
      result: { entity_type: 'contract_address', entity_id: CONTRACT_ID, metadata: {} },
    };
    expect(normalizeRecentResult(legacy)).toEqual({
      found: true,
      result: { entity_type: SearchResultType.ContractAddress, entity_id: CONTRACT_ID },
    });
  });

  test('keeps only the height of a v1 block saved by an older release', () => {
    const legacy = {
      found: true,
      result: {
        entity_type: 'block_hash',
        entity_id: '0xblock',
        block_data: { height: 12, burn_block_time: 1 },
        tx_count: 3,
      },
    };
    expect(normalizeRecentResult(legacy)).toEqual({
      found: true,
      result: {
        entity_type: SearchResultType.BlockHash,
        entity_id: '0xblock',
        block_data: { height: 12 },
      },
    });
  });

  test('preserves valid mempool statuses and drops unknown status values', () => {
    expect(
      normalizeRecentResult({
        found: true,
        result: {
          entity_type: SearchResultType.MempoolTxId,
          entity_id: TX_ID,
          status: 'dropped_replace_by_fee',
        },
      })
    ).toEqual({
      found: true,
      result: {
        entity_type: SearchResultType.MempoolTxId,
        entity_id: TX_ID,
        status: 'dropped_replace_by_fee',
      },
    });

    expect(
      normalizeRecentResult({
        found: true,
        result: {
          entity_type: SearchResultType.MempoolTxId,
          entity_id: TX_ID,
          status: 'invalid_status',
        },
      })
    ).toEqual({
      found: true,
      result: {
        entity_type: SearchResultType.MempoolTxId,
        entity_id: TX_ID,
      },
    });
  });

  test.each([
    [
      'the removed tx_list type',
      { found: true, result: { entity_type: 'tx_list', entity_id: 'FROM:SP1' } },
    ],
    ['a not-found entry', { found: false, result: { entity_type: 'unknown_hash' } }],
    [
      'a token without its summary',
      { found: true, result: { entity_type: 'token', entity_id: 'x' } },
    ],
    ['a non-object', 'garbage'],
  ])('drops %s', (_label, value) => {
    expect(normalizeRecentResult(value)).toBeNull();
  });
});

describe('getSearchEntityUrl', () => {
  const urlFor = (result: FoundResult['result']) =>
    getSearchEntityUrl(network, { found: true, result });

  test('links fungible tokens to their token page preserving the asset name', () => {
    expect(
      urlFor({
        entity_type: SearchResultType.Token,
        entity_id: tokenSummary.asset_identifier,
        token: tokenSummary as any,
      })
    ).toBe(`/token/${encodeURIComponent(CONTRACT_ID)}?asset=diko&chain=mainnet`);
  });

  test('gives distinct URLs to multiple fungible tokens in the same contract', () => {
    const first = urlFor({
      entity_type: SearchResultType.Token,
      entity_id: `${CONTRACT_ID}::token-a`,
      token: { ...tokenSummary, asset_name: 'token-a' } as any,
    });
    const second = urlFor({
      entity_type: SearchResultType.Token,
      entity_id: `${CONTRACT_ID}::token-b`,
      token: { ...tokenSummary, asset_name: 'token-b' } as any,
    });
    expect(first).toBe(`/token/${encodeURIComponent(CONTRACT_ID)}?asset=token-a&chain=mainnet`);
    expect(second).toBe(`/token/${encodeURIComponent(CONTRACT_ID)}?asset=token-b&chain=mainnet`);
  });

  test('links NFTs to their contract page', () => {
    expect(
      urlFor({
        entity_type: SearchResultType.Token,
        entity_id: `${CONTRACT_ID}::nft`,
        token: { ...tokenSummary, asset_type: 'nft' } as any,
      })
    ).toBe(`/txid/${encodeURIComponent(CONTRACT_ID)}?chain=mainnet`);
  });

  test('links Bitcoin blocks to the Bitcoin block page', () => {
    expect(
      urlFor({ entity_type: SearchResultType.BitcoinBlock, entity_id: '0xbtc', height: 1 })
    ).toBe('/btcblock/0xbtc?chain=mainnet');
  });

  test('links pending transactions to the transaction page', () => {
    expect(urlFor({ entity_type: SearchResultType.MempoolTxId, entity_id: TX_ID })).toBe(
      `/txid/${TX_ID}?chain=mainnet`
    );
  });

  test('returns nothing without a result', () => {
    expect(getSearchEntityUrl(network, undefined)).toBeUndefined();
  });
});
