import { isMetadataForSelectedAsset, isRiskyNFTContract, resolveFungibleTokenName } from '../utils';

describe('isRiskyNFTContract', () => {
  it('should return true for contract names ending with .StacksDao', () => {
    expect(isRiskyNFTContract('SP1J45NVEGQ7ZA4M57TGF0RAB00TMYCYG00X8EF5B.StacksDao')).toBe(true);
  });

  it('should return false for contract names with similar but different endings', () => {
    expect(isRiskyNFTContract('SP1J45NVEGQ7ZA4M57TGF0RAB00TMYCYG00X8EF5B.stacksdao')).toBe(false);
    expect(isRiskyNFTContract('SP1J45NVEGQ7ZA4M57TGF0RAB00TMYCYG00X8EF5B.StacksDAO')).toBe(false);
    expect(isRiskyNFTContract('SP1J45NVEGQ7ZA4M57TGF0RAB00TMYCYG00X8EF5B.StacksDaoExtra')).toBe(
      false
    );
  });

  it('should return false for invalid contract names', () => {
    expect(isRiskyNFTContract('')).toBe(false);
    expect(isRiskyNFTContract('not-a-contract')).toBe(false);
    expect(isRiskyNFTContract('SP1J45NVEGQ7ZA4M57TGF0RAB00TMYCYG00X8EF5B')).toBe(false);
  });
});

describe('resolveFungibleTokenName', () => {
  const tokens = [{ name: 'token-a' }, { name: 'token-b' }];

  it('selects the requested asset when present in the contract ABI', () => {
    expect(resolveFungibleTokenName(tokens, 'token-b')).toBe('token-b');
  });

  it('falls back to the first fungible token when no asset is requested', () => {
    expect(resolveFungibleTokenName(tokens)).toBe('token-a');
  });

  it('falls back to the first fungible token when the requested asset is not in the ABI', () => {
    expect(resolveFungibleTokenName(tokens, 'unknown')).toBe('token-a');
  });

  it('returns undefined when the contract defines no fungible tokens', () => {
    expect(resolveFungibleTokenName([], 'token-a')).toBeUndefined();
    expect(resolveFungibleTokenName(undefined, 'token-a')).toBeUndefined();
  });
});

describe('isMetadataForSelectedAsset', () => {
  const contractId = 'SP2C2YFP12AJZB4MABJBAJ55XECVS7E4PMMZ89YZR.multi-ft';

  it('returns true when metadata asset_identifier matches the selected asset', () => {
    expect(
      isMetadataForSelectedAsset({
        metadataAssetIdentifier: `${contractId}::token-b`,
        selectedAssetId: `${contractId}::token-b`,
        isPrimaryAsset: false,
      })
    ).toBe(true);
  });

  it('returns false when metadata asset_identifier belongs to a different asset', () => {
    expect(
      isMetadataForSelectedAsset({
        metadataAssetIdentifier: `${contractId}::token-a`,
        selectedAssetId: `${contractId}::token-b`,
        isPrimaryAsset: false,
      })
    ).toBe(false);
  });

  it('falls back to isPrimaryAsset when metadata asset_identifier is absent', () => {
    expect(
      isMetadataForSelectedAsset({
        selectedAssetId: `${contractId}::token-a`,
        isPrimaryAsset: true,
      })
    ).toBe(true);
    expect(
      isMetadataForSelectedAsset({
        selectedAssetId: `${contractId}::token-b`,
        isPrimaryAsset: false,
      })
    ).toBe(false);
  });
});
