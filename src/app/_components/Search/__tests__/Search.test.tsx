import { useGlobalContext } from '@/common/context/useGlobalContext';
import { useSearchQuery } from '@/common/queries/useSearchQuery';
import { NetworkModes } from '@/common/types/network';
import { FoundResult, SearchResultType } from '@/common/types/search-results';
import { renderWithProviders } from '@/common/utils/test-utils/render-utils';
import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { Search } from '../Search';

const mockPush = jest.fn();
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
}));
jest.mock('@/common/context/useGlobalContext');
jest.mock('@/common/queries/useSearchQuery', () => ({
  ...jest.requireActual('@/common/queries/useSearchQuery'),
  useSearchQuery: jest.fn(),
}));

const mockUseSearchQuery = useSearchQuery as jest.MockedFunction<typeof useSearchQuery>;

const CONTRACT_ID = 'SP2C2YFP12AJZB4MABJBAJ55XECVS7E4PMMZ89YZR.arkadiko-dao';
const TOKEN_CONTRACT_ID = 'SP2C2YFP12AJZB4MABJBAJ55XECVS7E4PMMZ89YZR.arkadiko-token';

const arkadikoResults: FoundResult[] = [
  {
    found: true,
    result: {
      entity_type: SearchResultType.ContractAddress,
      entity_id: CONTRACT_ID,
      contract: { contract_id: CONTRACT_ID } as any,
    },
  },
  {
    found: true,
    result: {
      entity_type: SearchResultType.Token,
      entity_id: `${TOKEN_CONTRACT_ID}::diko`,
      token: {
        asset_identifier: `${TOKEN_CONTRACT_ID}::diko`,
        asset_type: 'ft',
        contract_id: TOKEN_CONTRACT_ID,
        asset_name: 'diko',
      },
    },
  },
];

/** Search results the mocked query returns, by submitted term. */
let resultsByTerm: Record<string, FoundResult[]> = {};
const mockRefetch = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
  resultsByTerm = { arkadiko: arkadikoResults, nothing: [] };
  (useGlobalContext as jest.Mock).mockReturnValue({
    activeNetwork: { url: 'https://api.hiro.so', mode: NetworkModes.Mainnet },
  });
  mockUseSearchQuery.mockImplementation(
    (term: string) =>
      ({
        data: term ? resultsByTerm[term] : undefined,
        isLoading: false,
        isFetching: false,
        isError: false,
        refetch: mockRefetch,
      }) as any
  );
});

const input = () => screen.getByRole('searchbox');
const type = (value: string) => {
  // Focus first, as a user does: the dropdown only opens on a focused field.
  fireEvent.focus(input());
  fireEvent.change(input(), { target: { value } });
};
const pressEnter = () => fireEvent.keyDown(input(), { key: 'Enter' });

test('lists every result for the submitted term, with the Enter hint on the first only', () => {
  renderWithProviders(<Search />);
  type('arkadiko');
  pressEnter();

  expect(mockUseSearchQuery).toHaveBeenLastCalledWith('arkadiko');
  expect(screen.getByText('arkadiko-dao')).toBeInTheDocument();
  expect(screen.getByText('diko')).toBeInTheDocument();
  expect(screen.getAllByText('Enter')).toHaveLength(1);
  expect(mockPush).not.toHaveBeenCalled();
});

test('Enter opens the top result and remembers it as a recent result', () => {
  renderWithProviders(<Search />);
  type('arkadiko');
  pressEnter();
  pressEnter();

  expect(mockPush).toHaveBeenCalledWith(`/txid/${encodeURIComponent(CONTRACT_ID)}?chain=mainnet`);
  expect(JSON.parse(localStorage.getItem('recentResults')!)).toEqual([arkadikoResults[0]]);
});

test('clicking a result opens it', () => {
  renderWithProviders(<Search />);
  type('arkadiko');
  pressEnter();
  fireEvent.click(screen.getByText('diko'));

  expect(mockPush).toHaveBeenCalledWith(
    `/token/${encodeURIComponent(TOKEN_CONTRACT_ID)}?asset=diko&chain=mainnet`
  );
});

test('ranked results are focusable links so keyboard users can open lower-ranked matches', async () => {
  const user = userEvent.setup();
  renderWithProviders(<Search />);
  type('arkadiko');
  pressEnter();

  const links = screen.getAllByRole('link');
  expect(links).toHaveLength(2);
  expect(links[1]).toHaveAttribute(
    'href',
    `/token/${encodeURIComponent(TOKEN_CONTRACT_ID)}?asset=diko&chain=mainnet`
  );

  links[1].focus();
  expect(links[1]).toHaveFocus();
  await user.keyboard('{Enter}');

  expect(mockPush).toHaveBeenCalledWith(
    `/token/${encodeURIComponent(TOKEN_CONTRACT_ID)}?asset=diko&chain=mainnet`
  );
  expect(JSON.parse(localStorage.getItem('recentResults')!)).toEqual([arkadikoResults[1]]);
});

test('after the term is edited, Enter searches again instead of opening a stale result', () => {
  renderWithProviders(<Search />);
  type('arkadiko');
  pressEnter();
  type('nothing');

  expect(screen.queryByText('Enter')).not.toBeInTheDocument();
  pressEnter();

  expect(mockPush).not.toHaveBeenCalled();
  expect(mockUseSearchQuery).toHaveBeenLastCalledWith('nothing');
  expect(screen.getByText('No results found.')).toBeInTheDocument();
});

test('a complete address opens directly without searching', () => {
  const address = 'SP2C2YFP12AJZB4MABJBAJ55XECVS7E4PMMZ89YZR';
  renderWithProviders(<Search />);
  type(address);
  pressEnter();

  expect(mockPush).toHaveBeenCalledWith(`/address/${address}?chain=mainnet`);
  expect(mockUseSearchQuery).not.toHaveBeenCalledWith(address);
});

test('a complete 0x-prefixed hash goes through search so block hashes are not treated as tx ids', () => {
  const blockHash = `0x${'ab'.repeat(32)}`;
  resultsByTerm[blockHash] = [
    {
      found: true,
      result: {
        entity_type: SearchResultType.BlockHash,
        entity_id: blockHash,
        block_data: { height: 900000 },
      },
    },
  ];
  renderWithProviders(<Search />);
  type(blockHash);
  pressEnter();

  expect(mockUseSearchQuery).toHaveBeenLastCalledWith(blockHash);
  expect(mockPush).not.toHaveBeenCalled();

  pressEnter();
  expect(mockPush).toHaveBeenCalledWith(`/block/${blockHash}?chain=mainnet`);
});

test('resubmitting a failed query refetches instead of staying stuck on the error message', () => {
  mockUseSearchQuery.mockImplementation(
    (term: string) =>
      ({
        data: undefined,
        isLoading: false,
        isFetching: false,
        isError: !!term,
        refetch: mockRefetch,
      }) as any
  );

  renderWithProviders(<Search />);
  type('arkadiko');
  pressEnter();
  expect(screen.getByText('Search is unavailable right now.')).toBeInTheDocument();
  expect(mockRefetch).not.toHaveBeenCalled();

  pressEnter();
  expect(mockRefetch).toHaveBeenCalledTimes(1);
});

test('renders ranked results inside a scrollable container on mobile fullscreen', () => {
  renderWithProviders(<Search fullScreen />);
  type('arkadiko');
  pressEnter();

  const scrollContainer = screen.getByTestId('search-results-scroll-container');
  expect(scrollContainer).toHaveStyle({ overflowY: 'auto' });
});

test('shows Dropped badge for dropped mempool transactions and Pending for pending ones', () => {
  const droppedTxId = `0x${'11'.repeat(32)}`;
  const pendingTxId = `0x${'22'.repeat(32)}`;
  resultsByTerm[droppedTxId] = [
    {
      found: true,
      result: {
        entity_type: SearchResultType.MempoolTxId,
        entity_id: droppedTxId,
        status: 'dropped_replace_by_fee',
      },
    },
  ];
  resultsByTerm[pendingTxId] = [
    {
      found: true,
      result: {
        entity_type: SearchResultType.MempoolTxId,
        entity_id: pendingTxId,
        status: 'pending',
      },
    },
  ];

  renderWithProviders(<Search />);
  type(droppedTxId);
  pressEnter();
  expect(screen.getByText('Dropped')).toBeInTheDocument();
  expect(screen.queryByText('Pending')).not.toBeInTheDocument();

  type(pendingTxId);
  pressEnter();
  expect(screen.getByText('Pending')).toBeInTheDocument();
  expect(screen.queryByText('Dropped')).not.toBeInTheDocument();
});
