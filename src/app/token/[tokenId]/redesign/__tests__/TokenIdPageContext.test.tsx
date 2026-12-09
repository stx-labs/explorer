import { useContractById } from '@/common/queries/useContractById';
import { useFtMetadata } from '@/common/queries/useFtMetadata';
import { useHolders, useTokenSupply } from '@/common/queries/useHolders';
import { render, screen } from '@testing-library/react';

import { TokenIdPageDataProvider, useTokenIdPageData } from '../context/TokenIdPageContext';

jest.mock('@/common/queries/useContractById', () => ({ useContractById: jest.fn() }));
jest.mock('@/common/queries/useFtMetadata', () => ({ useFtMetadata: jest.fn() }));
jest.mock('@/common/queries/useHolders', () => ({
  useHolders: jest.fn(),
  useTokenSupply: jest.fn(),
}));

const CONTRACT_ID = 'SP2C2YFP12AJZB4MABJBAJ55XECVS7E4PMMZ89YZR.multi-ft';

function ContextInspector() {
  const { assetId, tokenData } = useTokenIdPageData();
  return (
    <div>
      <span data-testid="asset-id">{assetId ?? 'none'}</span>
      <span data-testid="name">{tokenData?.name ?? 'none'}</span>
      <span data-testid="symbol">{tokenData?.symbol ?? 'none'}</span>
      <span data-testid="decimals">{tokenData?.decimals ?? 'none'}</span>
      <span data-testid="total-supply">{tokenData?.totalSupply ?? 'none'}</span>
    </div>
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  (useContractById as jest.Mock).mockReturnValue({
    data: {
      abi: {
        fungible_tokens: [{ name: 'token-a' }, { name: 'token-b' }],
        functions: [],
      },
    },
    isLoading: false,
  });
  (useFtMetadata as jest.Mock).mockReturnValue({
    data: {
      name: 'Token A',
      symbol: 'TKA',
      decimals: 6,
      total_supply: '999999',
      asset_identifier: `${CONTRACT_ID}::token-a`,
    },
    isLoading: false,
  });
  (useHolders as jest.Mock).mockReturnValue({ data: undefined });
  (useTokenSupply as jest.Mock).mockReturnValue({ data: '500', isLoading: false });
});

describe('TokenIdPageDataProvider', () => {
  it('discards contract-level metadata when it belongs to a different asset than requested', () => {
    render(
      <TokenIdPageDataProvider
        tokenId={CONTRACT_ID}
        requestedAssetName="token-b"
        stxPrice={0}
        btcPrice={0}
        initialAddressRecentTransactionsData={undefined}
        tokenData={undefined}
        txBlockTime={undefined}
        txId={undefined}
        assetId={undefined}
        holders={undefined}
        supply={undefined}
        numFunctions={undefined}
      >
        <ContextInspector />
      </TokenIdPageDataProvider>
    );

    expect(screen.getByTestId('asset-id')).toHaveTextContent(`${CONTRACT_ID}::token-b`);
    expect(screen.getByTestId('name')).toHaveTextContent('token-b');
    expect(screen.getByTestId('symbol')).toHaveTextContent('none');
    expect(screen.getByTestId('decimals')).toHaveTextContent('none');
    expect(screen.getByTestId('total-supply')).toHaveTextContent('500');
  });

  it('uses contract-level metadata when asset_identifier matches the selected asset', () => {
    render(
      <TokenIdPageDataProvider
        tokenId={CONTRACT_ID}
        requestedAssetName="token-a"
        stxPrice={0}
        btcPrice={0}
        initialAddressRecentTransactionsData={undefined}
        tokenData={undefined}
        txBlockTime={undefined}
        txId={undefined}
        assetId={undefined}
        holders={undefined}
        supply={undefined}
        numFunctions={undefined}
      >
        <ContextInspector />
      </TokenIdPageDataProvider>
    );

    expect(screen.getByTestId('asset-id')).toHaveTextContent(`${CONTRACT_ID}::token-a`);
    expect(screen.getByTestId('name')).toHaveTextContent('Token A');
    expect(screen.getByTestId('symbol')).toHaveTextContent('TKA');
    expect(screen.getByTestId('decimals')).toHaveTextContent('6');
  });
});
