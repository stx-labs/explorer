import { validateStacksContractId } from '@/common/utils/utils';

import { RISKY_NFT_RULES } from './consts';

/**
 * Checks if a contract name matches any of the risky NFT patterns
 * @param contractName The contract name to check
 * @returns True if the contract name matches any risky pattern, false otherwise
 */
export function isRiskyNFTContract(contractName: string): boolean {
  if (!contractName || !validateStacksContractId(contractName)) return false;

  return RISKY_NFT_RULES.some(rule => rule.test(contractName));
}

/**
 * Selects the fungible token asset name for a token contract.
 * Uses `requestedAssetName` when the contract ABI defines it; otherwise falls back to the first FT.
 */
export function resolveFungibleTokenName(
  fungibleTokens: ReadonlyArray<{ name?: unknown }> | undefined,
  requestedAssetName?: string
): string | undefined {
  if (!fungibleTokens?.length) return undefined;
  if (requestedAssetName) {
    const matched = fungibleTokens.find(
      ft => typeof ft.name === 'string' && ft.name === requestedAssetName
    );
    if (matched && typeof matched.name === 'string') return matched.name;
  }
  const first = fungibleTokens[0]?.name;
  return typeof first === 'string' ? first : undefined;
}

/**
 * Checks whether contract-level FT metadata describes the selected fungible token asset.
 * When `metadataAssetIdentifier` is present, it must match `selectedAssetId`.
 * When it is absent, metadata is only trusted for the contract's primary (first) fungible token
 * or when no specific asset was selected.
 */
export function isMetadataForSelectedAsset({
  metadataAssetIdentifier,
  selectedAssetId,
  isPrimaryAsset = true,
}: {
  metadataAssetIdentifier?: string;
  selectedAssetId?: string;
  isPrimaryAsset?: boolean;
}): boolean {
  if (!selectedAssetId) return true;
  if (metadataAssetIdentifier) {
    return metadataAssetIdentifier === selectedAssetId;
  }
  return isPrimaryAsset;
}
