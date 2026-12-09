import { ExplorerLink } from '@/common/components/ExplorerLinks';
import {
  Flex,
  FlexProps,
  HStack,
  Icon,
  IconButton,
  Spinner,
  Stack,
  StackProps,
} from '@chakra-ui/react';
import { ArrowRight, Command, KeyReturn, MagnifyingGlass, X } from '@phosphor-icons/react';
import { useRouter } from 'next/navigation';
import * as React from 'react';
import { ReactNode, useCallback, useEffect } from 'react';

import { useGlobalContext } from '../../../common/context/useGlobalContext';
import { useSbtcNetworkMode } from '../../../common/hooks/useSbtcNetworkMode';
import {
  getSearchEntityUrl,
  useRecentResultsLocalStorage,
  useSearchQuery,
} from '../../../common/queries/useSearchQuery';
import { useAppDispatch, useAppSelector } from '../../../common/state/hooks';
import { FoundResult, SearchResultType } from '../../../common/types/search-results';
import { validateStacksAddress, validateStacksContractId } from '../../../common/utils/utils';
import {
  blur,
  clearSearchTerm,
  focus,
  selectIsSearchFieldFocused,
  selectSearchTerm,
  selectTempSearchTerm,
  setSearchTerm,
  setTempSearchTerm,
} from '../../../features/search/search-slice';
import { Button } from '../../../ui/Button';
import { Input, InputProps } from '../../../ui/Input';
import { Kbd } from '../../../ui/Kbd';
import { Text } from '../../../ui/Text';
import { getSbtcTokenPagePath } from '../NewNavBar/consts';
import { SearchResultItem, useSelectSearchResult } from './ResultItem';
import { SearchDoubleGradientBorderWrapper } from './SearchDoubleGradientBorderWrapper';

/**
 * Checks if the input unambiguously matches a Stacks address or contract ID.
 * Complete 0x-prefixed 32-byte hashes are intentionally excluded because transaction IDs,
 * Stacks block hashes, and Bitcoin block hashes share the same format and must be resolved
 * through v3 search.
 */
function getInstantSearchResult(input: string): FoundResult | null {
  if (!input || input.trim() === '') return null;

  const trimmedInput = input.trim();

  if (validateStacksContractId(trimmedInput)) {
    return {
      found: true,
      result: {
        entity_type: SearchResultType.ContractAddress,
        entity_id: trimmedInput,
      },
    } as FoundResult;
  }

  if (validateStacksAddress(trimmedInput)) {
    return {
      found: true,
      result: {
        entity_type: SearchResultType.StandardAddress,
        entity_id: trimmedInput,
      },
    } as FoundResult;
  }

  return null;
}

export function SearchResultsWrapper({
  children,
  ...stackProps
}: { children: ReactNode } & StackProps) {
  return (
    <Stack
      zIndex={-1}
      position={'absolute'}
      bg={'surfaceSecondary'}
      left={-3}
      right={-3}
      top={-3}
      borderRadius={['none', 'none', 'none', 'redesign.xxl']}
      boxShadow={'var(--stacks-shadows-elevation3)'}
      gap={4}
      {...stackProps}
    >
      {children}
    </Stack>
  );
}

function QuickLinkButton({ children, href }: { children: ReactNode; href: string }) {
  return (
    <ExplorerLink href={href} variant="noUnderline">
      <Button variant={'redesignTertiary'} size={'small'} alignItems="center">
        <Text textStyle="text-medium-xs" color="textSecondary">
          {children}
        </Text>
        <Icon w={3.5} h={3.5}>
          <ArrowRight />
        </Icon>
      </Button>
    </ExplorerLink>
  );
}

function QuickLinks() {
  const sbtcTokenPagePath = getSbtcTokenPagePath(useSbtcNetworkMode());

  return (
    <Stack
      backgroundColor={'surfacePrimary'}
      p={4}
      fontFamily="var(--font-instrument-sans)"
      gap={2}
      borderBottomLeftRadius="redesign.xxl"
      borderBottomRightRadius="redesign.xxl"
    >
      <Text fontSize={'xs'} color={'textSecondary'} lineHeight={'base'}>
        Quick links
      </Text>
      <Flex gap={2} flexWrap="wrap">
        {sbtcTokenPagePath && <QuickLinkButton href={sbtcTokenPagePath}>sBTC</QuickLinkButton>}
        <QuickLinkButton href={'/blocks'}>Blocks</QuickLinkButton>
        <QuickLinkButton href={'/transactions'}>Transactions</QuickLinkButton>
        <QuickLinkButton href={'/signers'}>Signers</QuickLinkButton>
      </Flex>
    </Stack>
  );
}

function ResultItems({
  title,
  items,
  showEnterHint = false,
  ...stackProps
}: {
  title?: string;
  items: FoundResult[];
  /** Marks the first result as the one Enter opens. */
  showEnterHint?: boolean;
} & StackProps) {
  const network = useGlobalContext().activeNetwork;
  if (!items.length) {
    return null;
  }
  return (
    <Stack px={4} fontFamily="var(--font-instrument-sans)" gap={2} {...stackProps}>
      {title && (
        <Text fontSize={'xs'} color={'textSecondary'} lineHeight={'base'}>
          {title}
        </Text>
      )}
      <Stack gap={1}>
        {items.map((item, index) => (
          <SearchResultItem
            key={`${item.result.entity_type}:${item.result.entity_id}`}
            item={item}
            url={getSearchEntityUrl(network, item) || '#'}
            iconType={showEnterHint && index === 0 ? 'enter' : 'arrow'}
          />
        ))}
      </Stack>
    </Stack>
  );
}

function HiddenSearchField(props: InputProps) {
  const dispatch = useAppDispatch();
  const inputRef = React.useRef<HTMLInputElement>(null);
  const isSearchFieldFocused = useAppSelector(selectIsSearchFieldFocused);

  useEffect(() => {
    if (isSearchFieldFocused) {
      inputRef.current?.focus();
    }
  }, [isSearchFieldFocused]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        dispatch(blur());
      }
      if (event.key === 'k' && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        dispatch(focus());
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [dispatch]);

  return (
    <Input
      ref={inputRef}
      id="search-bar"
      name="search-bar"
      display="block"
      type="search"
      autoComplete="off"
      autoCapitalize={'off'}
      autoCorrect={'off'}
      enterKeyHint={'search'}
      outline={'none'}
      border={'none'}
      fontSize="sm"
      color="textPrimary"
      bg={'transparent'}
      p={0}
      zIndex="docked"
      width={'full'}
      css={{
        caretColor: 'textPrimary',
        '::-webkit-search-cancel-button': {
          display: 'none',
        },
      }}
      _placeholder={{ color: 'textSecondary' }}
      _hover={{
        border: 'none',
        outline: 'none',
        boxShadow: 'none',
      }}
      _focus={{
        border: 'none',
        outline: 'none',
        boxShadow: 'none',
      }}
      onFocus={() => dispatch(focus())}
      {...props}
    />
  );
}

function StartElement() {
  return (
    <Flex
      background={'surfaceSecondary'}
      pl={4}
      pr={3}
      zIndex={1}
      alignItems={'center'}
      justifyContent={'center'}
      height={'full'}
    >
      <Icon className={'search-icon'} h={4} w={4} color={'iconSecondary'}>
        <MagnifyingGlass />
      </Icon>
    </Flex>
  );
}

function EndElement({ handleSearch }: { handleSearch: () => void }) {
  const dispatch = useAppDispatch();
  const isSearchFieldFocused = useAppSelector(selectIsSearchFieldFocused);
  const tempSearchTerm = useAppSelector(selectTempSearchTerm);
  return (
    <Flex
      alignItems={'center'}
      background={'surfaceSecondary'}
      px={2}
      zIndex={1}
      gap={1.5}
      height={'100%'}
    >
      {isSearchFieldFocused ? (
        !!tempSearchTerm ? (
          <>
            <Kbd onClick={handleSearch} cursor={'pointer'} display={{ base: 'none', md: 'flex' }}>
              <Icon h={3.5} w={3.5} color={'iconSecondary'}>
                <KeyReturn />
              </Icon>
            </Kbd>
            <Icon
              h={3.5}
              w={3.5}
              color={'iconSecondary'}
              cursor={'pointer'}
              onClick={() => {
                dispatch(clearSearchTerm());
              }}
            >
              <X />
            </Icon>
          </>
        ) : null
      ) : (
        <Kbd display={{ base: 'none', md: 'flex' }}>
          <Icon h={3.5} w={3}>
            <Command />
          </Icon>
          <Text fontSize={'xs'} fontFamily="var(--font-matter-mono)">
            K
          </Text>
        </Kbd>
      )}
    </Flex>
  );
}

function SearchInput({ onSearch, ...flexProps }: { onSearch: () => void } & FlexProps) {
  const dispatch = useAppDispatch();
  const tempSearchTerm = useAppSelector(selectTempSearchTerm);
  const isSearchFieldFocused = useAppSelector(selectIsSearchFieldFocused);

  // Start every page with an empty search bar.
  useEffect(() => {
    dispatch(setTempSearchTerm(''));
  }, [dispatch]);

  return (
    <SearchDoubleGradientBorderWrapper {...flexProps}>
      <Flex
        background={'surfaceSecondary'}
        alignItems={'center'}
        width={'full'}
        overflow="hidden"
        position="relative"
        borderRadius="redesign.lg"
        zIndex={3}
      >
        <StartElement />
        <Flex width={'full'} fontFamily="var(--font-instrument-sans)">
          <HiddenSearchField
            placeholder={
              isSearchFieldFocused
                ? ''
                : 'Search transactions, addresses, contracts, tokens, domains, and blocks'
            }
            onKeyDown={(e: React.KeyboardEvent<HTMLInputElement>) => {
              if (e.key === 'Enter') {
                onSearch();
              }
            }}
            onChange={(e: React.FormEvent<HTMLInputElement>) => {
              dispatch(setTempSearchTerm(e.currentTarget.value.trimStart()));
            }}
            value={tempSearchTerm}
          />
        </Flex>
        <EndElement handleSearch={onSearch} />
      </Flex>
    </SearchDoubleGradientBorderWrapper>
  );
}

function SearchMessage({ title, description }: { title: string; description: string }) {
  return (
    <Flex pt={18} pb={3} px={4}>
      <Stack px={4} py={3} bg="surfacePrimary" borderRadius={'redesign.lg'}>
        <Text textStyle="text-medium-sm" color="textSecondary">
          {title}
        </Text>
        <Text textStyle="text-regular-sm" color="textSecondary">
          {description}
        </Text>
      </Stack>
    </Flex>
  );
}

export function Search({ fullScreen = false }: { fullScreen?: boolean }) {
  const dispatch = useAppDispatch();
  const network = useGlobalContext().activeNetwork;
  const selectResult = useSelectSearchResult();
  const recentResults = useRecentResultsLocalStorage();

  const isSearchFieldFocused = useAppSelector(selectIsSearchFieldFocused);
  const searchTerm = useAppSelector(selectSearchTerm);
  const tempSearchTerm = useAppSelector(selectTempSearchTerm);
  const searchResponse = useSearchQuery(searchTerm);
  const { isError, isFetching, refetch } = searchResponse;
  const isLoading = searchResponse.isLoading || (isError && isFetching);
  const searchResults = searchResponse.data;
  // Results on screen belong to the submitted term; once the input changes, Enter searches again
  // rather than opening a result for the previous term.
  const resultsMatchInput = tempSearchTerm.trim() === searchTerm.trim();

  const instantSearchResult = React.useMemo(
    () => getInstantSearchResult(tempSearchTerm),
    [tempSearchTerm]
  );

  const handleSearch = useCallback(() => {
    const instantSearchUrl = getSearchEntityUrl(network, instantSearchResult);
    if (instantSearchResult && instantSearchUrl) {
      selectResult(instantSearchUrl, instantSearchResult);
      return;
    }
    const topResult = resultsMatchInput ? searchResults?.[0] : undefined;
    const topResultUrl = getSearchEntityUrl(network, topResult);
    if (topResult && topResultUrl) {
      selectResult(topResultUrl, topResult);
      return;
    }
    dispatch(focus());
    if (resultsMatchInput && isError && tempSearchTerm.trim()) {
      void refetch();
      return;
    }
    dispatch(setSearchTerm(tempSearchTerm));
  }, [
    dispatch,
    network,
    instantSearchResult,
    isError,
    refetch,
    resultsMatchInput,
    searchResults,
    selectResult,
    tempSearchTerm,
  ]);

  const Wrapper = useCallback(
    function Wrapper({ children }: { children: ReactNode }) {
      if (fullScreen) {
        return (
          <Flex
            position={isSearchFieldFocused ? 'absolute' : undefined}
            top={4}
            left={3}
            right={3}
            zIndex={2}
            bg={'surfaceTertiary'}
          >
            {children}
            {isSearchFieldFocused && (
              <IconButton
                h={12}
                w={12}
                color="iconPrimary"
                onClick={() => {
                  dispatch(blur());
                }}
                bg={'surfacePrimary'}
                position={'absolute'}
                top={-1}
                right={0}
                zIndex={10000}
                borderRadius={'redesign.lg'}
                _hover={{
                  bg: 'surfaceFifth',
                }}
              >
                <X />
              </IconButton>
            )}
          </Flex>
        );
      }
      return children;
    },
    [isSearchFieldFocused, fullScreen, dispatch]
  );

  const inputMaxWidthFullscreen =
    fullScreen && isSearchFieldFocused ? 'calc(100% - var(--stacks-spacing-16))' : 'none';

  return (
    <Wrapper>
      <HStack width="full" position={'relative'} zIndex={'modal'}>
        <SearchInput
          onSearch={handleSearch}
          maxW={[inputMaxWidthFullscreen, inputMaxWidthFullscreen, inputMaxWidthFullscreen, 'lg']}
          position={fullScreen && isSearchFieldFocused ? 'relative' : undefined}
        />
        {isSearchFieldFocused && (
          <SearchResultsWrapper
            height={fullScreen ? '100dvh' : 'auto'}
            maxH={fullScreen ? '100dvh' : 'calc(100vh - 6rem)'}
            overflow="hidden"
          >
            {isLoading ? (
              <Flex pt={18} pb={3} px={4} justifyContent={'center'}>
                <Spinner size="md" color="iconSecondary" borderWidth="1px" />
              </Flex>
            ) : instantSearchResult ? (
              <Stack pt={18}>
                <ResultItems items={[instantSearchResult]} showEnterHint px={3} pb={4} />
              </Stack>
            ) : searchResponse.isError ? (
              <SearchMessage
                title="Search is unavailable right now."
                description="Please try again in a moment."
              />
            ) : searchResults ? (
              searchResults.length === 0 ? (
                <SearchMessage
                  title="No results found."
                  description="Try a transaction ID, block hash or height, address, BNS name, contract ID or name, or token name."
                />
              ) : (
                <Stack
                  data-testid="search-results-scroll-container"
                  mt={18}
                  flex="1 1 auto"
                  minH={0}
                  maxH={fullScreen ? 'calc(100dvh - 5.5rem)' : 'min(65vh, calc(100vh - 10rem))'}
                  overflowY="auto"
                  overscrollBehavior="contain"
                >
                  <ResultItems
                    items={searchResults}
                    showEnterHint={resultsMatchInput}
                    px={3}
                    pb={fullScreen ? 8 : 4}
                  />
                </Stack>
              )
            ) : (
              <>
                <Stack gap={6} pt={16}>
                  <ResultItems title={'Recent results'} items={recentResults} />
                </Stack>
                {!fullScreen && <QuickLinks />}
              </>
            )}
          </SearchResultsWrapper>
        )}
      </HStack>
      {isSearchFieldFocused && (
        <Flex
          display={fullScreen ? 'none' : 'block'}
          position={'fixed'}
          top={0}
          left={0}
          right={0}
          bottom={0}
          backgroundColor={'blackAlpha.200'}
          backdropFilter={'blur(4px)'}
          zIndex={'overlay'}
          onClick={() => {
            dispatch(blur());
          }}
        />
      )}
    </Wrapper>
  );
}
