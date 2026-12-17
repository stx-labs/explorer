import { updateRecentResultsLocalStorage } from '@/common/queries/useSearchQuery';
import { useAppDispatch } from '@/common/state/hooks';
import {
  FoundResult,
  SearchResultType,
  SmartContractSearchSummary,
  TokenSearchSummary,
  TransactionSearchSummary,
} from '@/common/types/search-results';
import { blur, setSearchTerm, setTempSearchTerm } from '@/features/search/search-slice';
import { Flex, FlexProps, Icon } from '@chakra-ui/react';
import { ArrowRight, KeyReturn } from '@phosphor-icons/react';
import { useRouter } from 'next/navigation';
import { ReactNode, useCallback } from 'react';

import {
  getContractName,
  microToStacksFormatted,
  truncateMiddleDeprecated,
} from '../../../common/utils/utils';
import { Text } from '../../../ui/Text';
import BitcoinCircleIcon from '../../../ui/icons/BitcoinCircleIcon';
import StxIcon from '../../../ui/icons/StxIcon';
import { SearchItemTitle } from './SearchItemTitle';
import { TxTag } from './TxTag';

type ResultIconType = 'arrow' | 'enter';

/**
 * Navigates to a search result and closes the search: shared by clicks on a result and by Enter on
 * the search input. The result is remembered as a recent result.
 */
export function useSelectSearchResult() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  return useCallback(
    (url: string, result?: FoundResult) => {
      if (result) updateRecentResultsLocalStorage(result);
      dispatch(blur());
      router.push(url);
      dispatch(setTempSearchTerm(''));
      dispatch(setSearchTerm(''));
    },
    [dispatch, router]
  );
}

function ResultItemWrapper({
  children,
  url,
  result,
  iconType,
  ...props
}: {
  children: ReactNode;
  url: string;
  result?: FoundResult;
  iconType?: ResultIconType;
} & FlexProps) {
  const selectResult = useSelectSearchResult();
  return (
    <Flex
      asChild
      background={'surfacePrimary'}
      borderRadius={'redesign.md'}
      px={3.5}
      py={3}
      alignItems={'center'}
      gap={2}
      justifyContent={'space-between'}
      cursor={'pointer'}
      textDecoration={'none'}
      _hover={{
        background: 'surfaceFifth',
      }}
      _focusVisible={{
        background: 'surfaceFifth',
        outline: '2px solid',
        outlineColor: 'borderPrimary',
        outlineOffset: '1px',
      }}
      {...props}
    >
      <a
        href={url}
        onClick={event => {
          if (
            event.metaKey ||
            event.ctrlKey ||
            event.shiftKey ||
            event.altKey ||
            event.button !== 0
          ) {
            if (result) updateRecentResultsLocalStorage(result);
            return;
          }
          event.preventDefault();
          selectResult(url, result);
        }}
      >
        <Flex gap={4} flex={'1 1 auto'} minWidth={0} alignItems={'center'}>
          {children}
        </Flex>
        <ResultItemIcon type={iconType} />
      </a>
    </Flex>
  );
}

/** Hint shown at the end of a row. `enter` marks the row the Enter key opens. */
function ResultItemIcon({ type }: { type?: ResultIconType }) {
  if (type === 'enter') {
    return (
      <Flex
        alignItems={'center'}
        gap={1.5}
        flex={'0 0 auto'}
        display={{ base: 'none', md: 'flex' }}
      >
        <Icon h={3.5} w={3.5} color={'iconSecondary'}>
          <KeyReturn />
        </Icon>
        <Text fontSize={'xs'} color={'textSecondary'}>
          Enter
        </Text>
      </Flex>
    );
  }
  if (type === 'arrow') {
    return (
      <Icon h={4} w={4} color={'iconSecondary'}>
        <ArrowRight />
      </Icon>
    );
  }
  return null;
}

function SecondaryText({ children }: { children: ReactNode }) {
  return (
    <Text fontSize={'sm'} color={'textPrimary'} whiteSpace={'nowrap'}>
      {children}
    </Text>
  );
}

function TxSummaryContent({ tx }: { tx: TransactionSearchSummary }) {
  const status = tx.status === 'success' ? 'confirmed' : 'failed';
  switch (tx.type) {
    case 'token_transfer':
      return (
        <>
          <SearchItemTitle>{microToStacksFormatted(tx.token_transfer.amount)} STX</SearchItemTitle>
          <Flex gap={1.5} alignItems={'center'}>
            <SecondaryText>{truncateMiddleDeprecated(tx.sender.address, 4)}</SecondaryText>
            <Icon h={4} w={4} color={'textTertiary'}>
              <ArrowRight />
            </Icon>
            <Text fontSize={'sm'} color={'textSecondary'} whiteSpace={'nowrap'}>
              {truncateMiddleDeprecated(tx.token_transfer.recipient, 4)}
            </Text>
          </Flex>
          <TxTag type={status} />
        </>
      );
    default: {
      const title =
        tx.type === 'contract_call'
          ? tx.contract_call.function_name
          : tx.type === 'smart_contract'
            ? getContractName(tx.smart_contract.contract_id)
            : tx.type === 'coinbase'
              ? 'Coinbase'
              : tx.type === 'tenure_change'
                ? 'Tenure Change'
                : 'Poison Microblock';
      return (
        <>
          <SearchItemTitle>{title}</SearchItemTitle>
          <SecondaryText>{truncateMiddleDeprecated(tx.tx_id, 4)}</SecondaryText>
          <TxTag type={status} />
        </>
      );
    }
  }
}

function ContractContent({ contract }: { contract: SmartContractSearchSummary }) {
  return (
    <>
      <SearchItemTitle>{getContractName(contract.contract_id)}</SearchItemTitle>
      <SecondaryText>
        {truncateMiddleDeprecated(contract.contract_id.split('.')[0], 4)}
      </SecondaryText>
    </>
  );
}

function TokenContent({ token }: { token: TokenSearchSummary }) {
  return (
    <>
      <SearchItemTitle>{token.asset_name}</SearchItemTitle>
      <SecondaryText>{getContractName(token.contract_id)}</SecondaryText>
      <Text
        fontSize={'xs'}
        fontWeight={'medium'}
        color={'textSecondary'}
        background={'surfaceTertiary'}
        borderRadius={'redesign.md'}
        px={1.5}
        py={0.5}
      >
        {token.asset_type === 'ft' ? 'Token' : 'NFT'}
      </Text>
    </>
  );
}

function BlockContent({
  height,
  hash,
  chain,
}: {
  height: number;
  hash: string;
  chain: 'stx' | 'btc';
}) {
  return (
    <>
      <SearchItemTitle>
        <Flex
          alignItems={'center'}
          gap={1.5}
          background={'surfaceTertiary'}
          px={1.5}
          py={1}
          borderRadius={'redesign.md'}
        >
          {chain === 'stx' ? (
            <Icon
              h={4}
              w={4}
              color={'white'}
              background={'accent.stacks-500'}
              px={1}
              borderRadius={'redesign.xs'}
            >
              <StxIcon />
            </Icon>
          ) : (
            <Icon h={4} w={4} color={'accent.bitcoin-500'}>
              <BitcoinCircleIcon />
            </Icon>
          )}
          <Text
            color={'textPrimary'}
            textDecoration={'underline'}
            fontSize={'sm'}
            lineHeight={'base'}
            fontFamily="var(--font-matter-mono)"
          >
            #{height}
          </Text>
        </Flex>
      </SearchItemTitle>
      <SecondaryText>{truncateMiddleDeprecated(hash, 4)}</SecondaryText>
    </>
  );
}

function SearchResultContent({ item }: { item: FoundResult }) {
  const result = item.result;
  switch (result.entity_type) {
    case SearchResultType.BnsAddress:
      return (
        <>
          <SearchItemTitle>{result.display_name}</SearchItemTitle>
          <SecondaryText>{truncateMiddleDeprecated(result.entity_id, 5)}</SecondaryText>
        </>
      );
    case SearchResultType.BlockHash:
      return <BlockContent height={result.block_data.height} hash={result.entity_id} chain="stx" />;
    case SearchResultType.BitcoinBlock:
      return <BlockContent height={result.height} hash={result.entity_id} chain="btc" />;
    case SearchResultType.TxId:
      if (result.tx) return <TxSummaryContent tx={result.tx} />;
      break;
    case SearchResultType.MempoolTxId: {
      const tagType = result.status && result.status !== 'pending' ? 'dropped' : 'pending';
      return (
        <>
          <SearchItemTitle>{truncateMiddleDeprecated(result.entity_id, 8)}</SearchItemTitle>
          <TxTag type={tagType} />
        </>
      );
    }
    case SearchResultType.ContractAddress:
      if (result.contract) return <ContractContent contract={result.contract} />;
      break;
    case SearchResultType.Token:
      return <TokenContent token={result.token} />;
  }
  // Addresses, and instant (syntax-only) matches that haven't been looked up yet.
  return <SearchItemTitle>{result.entity_id}</SearchItemTitle>;
}

export function SearchResultItem({
  item,
  url,
  iconType = 'arrow',
}: {
  item: FoundResult;
  url: string;
  iconType?: ResultIconType;
}) {
  const isBlock =
    item.result.entity_type === SearchResultType.BlockHash ||
    item.result.entity_type === SearchResultType.BitcoinBlock;
  return (
    <ResultItemWrapper url={url} result={item} iconType={iconType} py={isBlock ? 2.5 : 3}>
      <SearchResultContent item={item} />
    </ResultItemWrapper>
  );
}
