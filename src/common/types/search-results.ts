'use client';

import { OperationResponse } from '@stacks/blockchain-api-client';

import { MempoolTransactionSummary } from './tx-v3';

/** A single result of `GET /extended/v3/search`, tagged with the kind of entity it refers to. */
export type ApiSearchResult = OperationResponse['search']['results'][number];

type ApiSearchResultOf<T extends ApiSearchResult['type']> = Extract<
  ApiSearchResult,
  { type: T }
>['result'];

export type TransactionSearchSummary = ApiSearchResultOf<'transaction'>;
export type SmartContractSearchSummary = ApiSearchResultOf<'smart_contract'>;
export type TokenSearchSummary = ApiSearchResultOf<'token'>;

export enum SearchResultType {
  TxId = 'tx_id',
  MempoolTxId = 'mempool_tx_id',
  BlockHash = 'block_hash',
  BitcoinBlock = 'bitcoin_block',
  StandardAddress = 'standard_address',
  BnsAddress = 'bns_address',
  ContractAddress = 'contract_address',
  Token = 'token',
}

/**
 * One entity the search bar can link to. Results are also persisted in localStorage as "recent
 * results", so the shape must stay readable across releases: see `normalizeRecentResult`.
 */
export interface FoundResult {
  found: true;
  result:
    | AddressSearchResult
    | BnsSearchResult
    | ContractSearchResult
    | TxSearchResult
    | MempoolTxSearchResult
    | BlockSearchResult
    | BitcoinBlockSearchResult
    | TokenSearchResult;
}

export interface AddressSearchResult {
  entity_type: SearchResultType.StandardAddress;
  entity_id: string;
}

export interface BnsSearchResult {
  entity_type: SearchResultType.BnsAddress;
  entity_id: string;
  display_name: string;
}

export interface ContractSearchResult {
  entity_type: SearchResultType.ContractAddress;
  entity_id: string;
  /** Absent for instant (syntax-only) matches, which haven't been looked up yet. */
  contract?: SmartContractSearchSummary;
}

export interface TxSearchResult {
  entity_type: SearchResultType.TxId;
  entity_id: string;
  /** Absent for instant (syntax-only) matches, which haven't been looked up yet. */
  tx?: TransactionSearchSummary;
}

export type MempoolTxStatus = MempoolTransactionSummary['status'];

export interface MempoolTxSearchResult {
  entity_type: SearchResultType.MempoolTxId;
  entity_id: string;
  /** Absent for legacy recent results saved before mempool statuses were preserved. */
  status?: MempoolTxStatus;
}

export interface BlockSearchResult {
  entity_type: SearchResultType.BlockHash;
  entity_id: string;
  block_data: { height: number };
}

export interface BitcoinBlockSearchResult {
  entity_type: SearchResultType.BitcoinBlock;
  entity_id: string;
  height: number;
}

export interface TokenSearchResult {
  entity_type: SearchResultType.Token;
  /** The asset identifier, `<contract_id>::<asset_name>`. */
  entity_id: string;
  token: TokenSearchSummary;
}
