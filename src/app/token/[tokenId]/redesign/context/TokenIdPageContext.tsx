'use client';

import { useContractById } from '@/common/queries/useContractById';
import { useFtMetadata } from '@/common/queries/useFtMetadata';
import { useHolders, useTokenSupply } from '@/common/queries/useHolders';
import { FtHolderListResponse } from '@/common/types/tokens-v3';
import { PrincipalTransactionSummaryListResponse } from '@/common/types/tx-v3';
import { ReactNode, createContext, useContext, useMemo } from 'react';

import { MergedTokenData } from '../../types';
import { isMetadataForSelectedAsset, resolveFungibleTokenName } from '../../utils';

interface TokenIdPageDataContextType {
  stxPrice: number;
  btcPrice: number;
  initialAddressRecentTransactionsData: PrincipalTransactionSummaryListResponse | undefined;
  tokenId: string;
  tokenData: MergedTokenData | undefined;
  txBlockTime: number | undefined;
  txId: string | undefined;
  assetId: string | undefined;
  holders: FtHolderListResponse | undefined;
  // On-chain total supply in the token's base units, as a string-quoted integer.
  supply: string | undefined;
  numFunctions: number | undefined;
  isLoadingTokenData: boolean;
}

const TokenIdPageDataContext = createContext<TokenIdPageDataContextType | undefined>(undefined);

interface TokenIdPageDataProviderProps
  extends Omit<TokenIdPageDataContextType, 'isLoadingTokenData'> {
  children: ReactNode;
  requestedAssetName?: string;
  skipClientMetadataFetch?: boolean;
}

export function TokenIdPageDataProvider({
  children,
  stxPrice,
  btcPrice,
  initialAddressRecentTransactionsData,
  tokenId,
  tokenData: ssrTokenData,
  txBlockTime,
  txId,
  assetId: ssrAssetId,
  requestedAssetName,
  skipClientMetadataFetch = false,
  holders: ssrHolders,
  supply: ssrSupply,
  numFunctions: ssrNumFunctions,
}: TokenIdPageDataProviderProps) {
  const { data: contractInfo, isLoading: isLoadingContract } = useContractById(tokenId, {
    enabled: !ssrAssetId,
  });

  const primaryFtName = useMemo(
    () => resolveFungibleTokenName(contractInfo?.abi?.fungible_tokens),
    [contractInfo]
  );

  const selectedFtName = useMemo(
    () => resolveFungibleTokenName(contractInfo?.abi?.fungible_tokens, requestedAssetName),
    [contractInfo, requestedAssetName]
  );

  const clientAssetId = useMemo(() => {
    if (ssrAssetId) return ssrAssetId;
    return selectedFtName ? `${tokenId}::${selectedFtName}` : undefined;
  }, [ssrAssetId, selectedFtName, tokenId]);

  const isPrimaryAsset = !selectedFtName || selectedFtName === primaryFtName;

  const needsMetadataFetch =
    !skipClientMetadataFetch && (!ssrTokenData || typeof ssrTokenData.decimals !== 'number');

  const needsSupplyFetch = !ssrSupply;

  const { data: ftMetadata, isLoading: isLoadingFtMetadata } = useFtMetadata(tokenId, {
    enabled: needsMetadataFetch,
  });

  const { data: clientHoldersData } = useHolders(clientAssetId || '', 1, undefined, {
    enabled: !ssrHolders && !!clientAssetId,
  });

  const { data: clientSupply, isLoading: isLoadingSupply } = useTokenSupply(clientAssetId || '', {
    enabled: needsSupplyFetch && !!clientAssetId,
  });

  const supply = ssrSupply ?? clientSupply;

  const clientNumFunctions = useMemo(() => {
    if (ssrNumFunctions !== undefined) return ssrNumFunctions;
    return contractInfo?.abi?.functions?.length;
  }, [ssrNumFunctions, contractInfo]);

  const validatedFtMetadata = useMemo(() => {
    if (!ftMetadata || skipClientMetadataFetch) return undefined;
    if (requestedAssetName && !ssrAssetId && isLoadingContract) return undefined;
    const expectedAssetId =
      clientAssetId ?? (requestedAssetName ? `${tokenId}::${requestedAssetName}` : undefined);
    const matchesSelectedAsset = isMetadataForSelectedAsset({
      metadataAssetIdentifier: ftMetadata.asset_identifier,
      selectedAssetId: expectedAssetId,
      isPrimaryAsset,
    });
    return matchesSelectedAsset ? ftMetadata : undefined;
  }, [
    ftMetadata,
    skipClientMetadataFetch,
    requestedAssetName,
    ssrAssetId,
    isLoadingContract,
    clientAssetId,
    tokenId,
    isPrimaryAsset,
  ]);

  const fallbackAssetName = clientAssetId?.split('::')[1];

  const tokenData = useMemo((): MergedTokenData | undefined => {
    const decimals = ssrTokenData?.decimals ?? validatedFtMetadata?.decimals;

    const totalSupply = ssrTokenData?.totalSupply ?? (supply ? parseFloat(supply) : undefined);

    return {
      ...ssrTokenData,
      name:
        ssrTokenData?.name ??
        validatedFtMetadata?.metadata?.name ??
        validatedFtMetadata?.name ??
        fallbackAssetName,
      symbol: ssrTokenData?.symbol ?? validatedFtMetadata?.symbol,
      imageUri: ssrTokenData?.imageUri ?? validatedFtMetadata?.image_uri,
      decimals,
      totalSupply,
    };
  }, [ssrTokenData, validatedFtMetadata, supply, fallbackAssetName]);

  const isLoadingTokenData =
    (needsMetadataFetch && isLoadingFtMetadata) ||
    (!ssrAssetId && isLoadingContract) ||
    (typeof ssrTokenData?.totalSupply !== 'number' &&
      needsSupplyFetch &&
      !!clientAssetId &&
      isLoadingSupply);

  const holders = ssrHolders || clientHoldersData;

  const contextValue = {
    stxPrice,
    btcPrice,
    initialAddressRecentTransactionsData,
    tokenId,
    tokenData,
    txBlockTime,
    txId,
    assetId: clientAssetId,
    holders,
    supply,
    numFunctions: clientNumFunctions,
    isLoadingTokenData,
  };

  return (
    <TokenIdPageDataContext.Provider value={contextValue}>
      {children}
    </TokenIdPageDataContext.Provider>
  );
}

export function useTokenIdPageData() {
  const context = useContext(TokenIdPageDataContext);
  if (!context) {
    throw new Error('useTokenIdPageData must be used within a TokenIdPageDataProvider');
  }
  return context;
}
