'use client';

import { useQuery } from '@tanstack/react-query';
import { getNameInfo } from 'bns-v2-sdk';

import { ApiError } from '../../api/ApiError';
import { callApiWithErrorHandling } from '../../api/callApiWithErrorHandling';
import { useApiClient } from '../../api/useApiClient';
import { useGlobalContext } from '../context/useGlobalContext';
import { Network, NetworkModes } from '../types/network';
import {
  ApiSearchResult,
  FoundResult,
  MempoolTxStatus,
  SearchResultType,
} from '../types/search-results';
import { buildUrl } from '../utils/buildUrl';
import { hasBnsExtension } from '../utils/utils';

/** A complete 32-byte hash, with or without its `0x` prefix. */
const FULL_HASH_REGEX = /^(?:0x)?[0-9a-fA-F]{64}$/;

export async function searchByBnsName(
  networkMode: NetworkModes,
  bnsName: string
): Promise<FoundResult | null> {
  try {
    const nameInfo = await getNameInfo({
      fullyQualifiedName: bnsName,
      network: networkMode,
    });
    if (!nameInfo?.owner) return null;
    return {
      found: true,
      result: {
        entity_type: SearchResultType.BnsAddress,
        entity_id: nameInfo.owner,
        display_name: bnsName,
      },
    };
  } catch {
    return null;
  }
}

/** Maps a `GET /extended/v3/search` result onto the entity the search bar links to. */
export function apiSearchResultToFoundResult(apiResult: ApiSearchResult): FoundResult {
  switch (apiResult.type) {
    case 'block':
      return {
        found: true,
        result: {
          entity_type: SearchResultType.BlockHash,
          entity_id: apiResult.result.hash,
          block_data: { height: apiResult.result.height },
        },
      };
    case 'bitcoin_block':
      return {
        found: true,
        result: {
          entity_type: SearchResultType.BitcoinBlock,
          entity_id: apiResult.result.hash,
          height: apiResult.result.height,
        },
      };
    case 'transaction':
      return {
        found: true,
        result: {
          entity_type: SearchResultType.TxId,
          entity_id: apiResult.result.tx_id,
          tx: apiResult.result,
        },
      };
    case 'address':
      return {
        found: true,
        result: {
          entity_type: SearchResultType.StandardAddress,
          entity_id: apiResult.result.principal,
        },
      };
    case 'smart_contract':
      return {
        found: true,
        result: {
          entity_type: SearchResultType.ContractAddress,
          entity_id: apiResult.result.contract_id,
          contract: apiResult.result,
        },
      };
    case 'token':
      return {
        found: true,
        result: {
          entity_type: SearchResultType.Token,
          entity_id: apiResult.result.asset_identifier,
          token: apiResult.result,
        },
      };
  }
}

/**
 * v3 search only covers mined entities. When the term is a complete hash that matched no
 * transaction, look it up directly: `GET /extended/v3/transactions/{tx_id}` also serves mempool
 * transactions, so a pending tx id still finds its page.
 */
async function lookUpTxByHash(
  apiClient: ReturnType<typeof useApiClient>,
  hash: string
): Promise<FoundResult | null> {
  const txId = `0x${hash.replace(/^0x/i, '').toLowerCase()}`;
  // Called without `callApiWithErrorHandling`: a 404 is the expected outcome for most hashes, not
  // an error worth reporting.
  const { data, error, response } = await apiClient.GET('/extended/v3/transactions/{tx_id}', {
    params: { path: { tx_id: txId } },
  });
  if (error) {
    if (response?.status === 404) return null;
    throw new ApiError({
      message: `Transaction lookup failed${response?.status ? ` (${response.status})` : ''}`,
      status: response?.status,
      endpoint: '/extended/v3/transactions/{tx_id}',
      method: 'GET',
    });
  }
  if (!data) return null;
  if ('block' in data) {
    return { found: true, result: { entity_type: SearchResultType.TxId, entity_id: data.tx_id } };
  }
  return {
    found: true,
    result: {
      entity_type: SearchResultType.MempoolTxId,
      entity_id: data.tx_id,
      status: data.status,
    },
  };
}

export async function searchEntities(
  apiClient: ReturnType<typeof useApiClient>,
  networkMode: NetworkModes,
  term: string
): Promise<FoundResult[]> {
  if (hasBnsExtension(term)) {
    const bnsResult = await searchByBnsName(networkMode, term);
    return bnsResult ? [bnsResult] : [];
  }

  let apiResults: ApiSearchResult[];
  try {
    const response = await callApiWithErrorHandling(apiClient, '/extended/v3/search', {
      params: { query: { q: term } },
    });
    apiResults = response.results;
  } catch (error) {
    // A 400 means the term can't refer to any entity (too short, or not a hash, height, address,
    // or name): that's simply no results.
    if (error instanceof ApiError && error.status === 400) return [];
    throw error;
  }

  const results = apiResults.map(apiSearchResultToFoundResult);
  if (FULL_HASH_REGEX.test(term) && !apiResults.some(r => r.type === 'transaction')) {
    try {
      const txResult = await lookUpTxByHash(apiClient, term);
      if (txResult) results.unshift(txResult);
    } catch (error) {
      if (results.length === 0) throw error;
    }
  }
  return results;
}

export function useSearchQuery(term: string) {
  const { activeNetwork } = useGlobalContext();
  const apiClient = useApiClient();
  const trimmedTerm = term.trim();
  return useQuery({
    queryKey: ['search', activeNetwork.url, trimmedTerm],
    queryFn: () => searchEntities(apiClient, activeNetwork.mode, trimmedTerm),
    enabled: !!trimmedTerm,
    retry: false,
    refetchOnWindowFocus: false,
    staleTime: 1 * 60 * 1000,
  });
}

export function getSearchEntityUrl(activeNetwork: Network, result?: FoundResult | null) {
  if (!result?.found) return;
  const { entity_id } = result.result;
  switch (result.result.entity_type) {
    case SearchResultType.BlockHash:
      return buildUrl(`/block/${encodeURIComponent(entity_id)}`, activeNetwork);
    case SearchResultType.BitcoinBlock:
      return buildUrl(`/btcblock/${encodeURIComponent(entity_id)}`, activeNetwork);
    case SearchResultType.ContractAddress:
    case SearchResultType.MempoolTxId:
    case SearchResultType.TxId:
      return buildUrl(`/txid/${encodeURIComponent(entity_id)}`, activeNetwork);
    case SearchResultType.StandardAddress:
    case SearchResultType.BnsAddress:
      return buildUrl(`/address/${encodeURIComponent(entity_id)}`, activeNetwork);
    case SearchResultType.Token: {
      // Fungible tokens have a token page; NFT collections only have their contract's page.
      const { asset_type, contract_id, asset_name } = result.result.token;
      if (asset_type === 'ft') {
        const path = asset_name
          ? `/token/${encodeURIComponent(contract_id)}?asset=${encodeURIComponent(asset_name)}`
          : `/token/${encodeURIComponent(contract_id)}`;
        return buildUrl(path, activeNetwork);
      }
      return buildUrl(`/txid/${encodeURIComponent(contract_id)}`, activeNetwork);
    }
  }
}

const RECENT_RESULTS_KEY = 'recentResults';
const RECENT_RESULTS_LIMIT = 3;
const MEMPOOL_TX_STATUSES = new Set<string>([
  'pending',
  'dropped_replace_by_fee',
  'dropped_replace_across_fork',
  'dropped_too_expensive',
  'dropped_stale_garbage_collect',
  'dropped_problematic',
]);

const isRecord = (value: unknown): value is Record<string, any> =>
  typeof value === 'object' && value !== null;

/**
 * Validates a recent result read back from localStorage, dropping it when it can't be rendered.
 * Entries saved by older releases carry v1 API payloads (`metadata`, `tx_data`) or the removed
 * `tx_list` type; only the fields this release understands are kept.
 */
export function normalizeRecentResult(value: unknown): FoundResult | null {
  if (!isRecord(value) || value.found !== true || !isRecord(value.result)) return null;
  const { entity_type, entity_id } = value.result;
  if (typeof entity_id !== 'string') return null;
  const result = value.result;
  switch (entity_type) {
    case SearchResultType.StandardAddress:
      return { found: true, result: { entity_type, entity_id } };
    case SearchResultType.MempoolTxId:
      return {
        found: true,
        result: {
          entity_type,
          entity_id,
          ...(typeof result.status === 'string' && MEMPOOL_TX_STATUSES.has(result.status)
            ? { status: result.status as MempoolTxStatus }
            : {}),
        },
      };
    case SearchResultType.BnsAddress:
      if (typeof result.display_name !== 'string') return null;
      return { found: true, result: { entity_type, entity_id, display_name: result.display_name } };
    case SearchResultType.TxId:
      return {
        found: true,
        result: {
          entity_type,
          entity_id,
          ...(isRecord(result.tx) && typeof result.tx.type === 'string' ? { tx: result.tx } : {}),
        },
      };
    case SearchResultType.ContractAddress:
      return {
        found: true,
        result: {
          entity_type,
          entity_id,
          ...(isRecord(result.contract) && typeof result.contract.contract_id === 'string'
            ? { contract: result.contract }
            : {}),
        },
      };
    case SearchResultType.BlockHash:
      if (!isRecord(result.block_data) || typeof result.block_data.height !== 'number') return null;
      return {
        found: true,
        result: { entity_type, entity_id, block_data: { height: result.block_data.height } },
      };
    case SearchResultType.BitcoinBlock:
      if (typeof result.height !== 'number') return null;
      return { found: true, result: { entity_type, entity_id, height: result.height } };
    case SearchResultType.Token:
      if (!isRecord(result.token) || typeof result.token.contract_id !== 'string') return null;
      return { found: true, result: { entity_type, entity_id, token: result.token as any } };
    default:
      return null;
  }
}

function readRecentResults(): FoundResult[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(RECENT_RESULTS_KEY) || '[]');
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map(normalizeRecentResult)
      .filter((result): result is FoundResult => result !== null);
  } catch {
    return [];
  }
}

export function updateRecentResultsLocalStorage(resultItem: FoundResult) {
  try {
    const filteredResults = readRecentResults().filter(
      result => result.result.entity_id !== resultItem.result.entity_id
    );
    localStorage.setItem(
      RECENT_RESULTS_KEY,
      JSON.stringify([resultItem, ...filteredResults].slice(0, RECENT_RESULTS_LIMIT))
    );
  } catch {
    // Storage can be unavailable (private mode, quota); recent results are a convenience only.
  }
}

export function useRecentResultsLocalStorage() {
  return readRecentResults();
}
