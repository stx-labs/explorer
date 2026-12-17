import { TxLink } from '@/common/components/ExplorerLinks';
import { TransactionStatus as TransactionStatusEnum } from '@/common/constants/constants';
import { MempoolTransactionSummary, TransactionSummary } from '@/common/types/tx-v3';
import { getTransactionStatus, getTxTitle } from '@/common/utils/transactions';
import { truncateHex } from '@/common/utils/utils';
import { getV3MempoolTxTitle, getV3TxStatus, getV3TxTitle } from '@/features/txs-list/utils';
import { TransactionTypeBadge } from '@/ui/Badge';
import { Text } from '@/ui/Text';
import { Tooltip } from '@/ui/Tooltip';
import StacksIconThin from '@/ui/icons/StacksIconThin';
import { Flex, Icon } from '@chakra-ui/react';
import { ArrowRight, Clock, Question, XCircle } from '@phosphor-icons/react';
import { ReactNode } from 'react';

import {
  MempoolTransaction,
  MempoolTransactionStatus,
  Transaction,
  TransactionStatus,
} from '@stacks/stacks-blockchain-api-types';

import { EllipsisText } from '../CommonTableCellRenderers';
import type { TxDirection } from './txSummaryColumns';

export const TxTypeCellRenderer = ({ txType }: { txType: string }) => {
  return <TransactionTypeBadge txType={txType} />;
};

export const TxLinkCellRenderer = (value: string) => {
  return (
    <TxLink txId={value} variant="tableLink">
      <EllipsisText>{truncateHex(value, 4, 5, false)}</EllipsisText>
    </TxLink>
  );
};

export const AmountCellRenderer = (value: number) => {
  return (
    <Flex alignItems="center" gap={1}>
      <Icon h={3} w={3} color="textSecondary">
        <StacksIconThin />
      </Icon>
      <EllipsisText fontSize="sm">{value} STX</EllipsisText>
    </Flex>
  );
};

export const TimeStampCellRenderer = (value: string, tooltip?: string) => {
  const content = (
    <Flex
      alignItems="center"
      bg="surfacePrimary"
      borderRadius="md"
      py={0.5}
      px={1}
      w="fit-content"
      _groupHover={{
        bg: 'surfaceTertiary',
      }}
    >
      <EllipsisText
        fontSize="xs"
        fontFamily="var(--font-matter-mono)"
        suppressHydrationWarning={true}
      >
        {value}
      </EllipsisText>
    </Flex>
  );

  if (tooltip) {
    return (
      <Tooltip content={tooltip} variant="redesignPrimary">
        {content}
      </Tooltip>
    );
  }

  return content;
};

export const IconCellRenderer = (value: ReactNode) => {
  return (
    <Icon h={3} w={3} color="textSecondary">
      {value}
    </Icon>
  );
};

type TxStatusTagStatus =
  | TransactionStatus
  | MempoolTransactionStatus
  | TransactionSummary['status'];

function getTxStatusIcon(status: TxStatusTagStatus) {
  switch (status) {
    case 'pending':
      return <Clock />;
    case 'abort_by_post_condition':
    case 'abort_by_response':
    case 'problematic_skipped':
      return <XCircle />;
    default:
      return <Question />;
  }
}

function getTxStatusIconColor(status: TxStatusTagStatus) {
  switch (status) {
    case 'pending':
      return 'feedback.bronze-600';
    case 'abort_by_post_condition':
    case 'abort_by_response':
    case 'problematic_skipped':
      return 'feedback.red-600';
    default:
      return 'iconSecondary';
  }
}

function getTxStatusBgColor(status: TxStatusTagStatus) {
  switch (status) {
    case 'pending':
      return 'transactionStatus.pending';
    case 'abort_by_post_condition':
    case 'abort_by_response':
    case 'problematic_skipped':
      return 'transactionStatus.failed';
    default:
      return 'surfaceSecondary';
  }
}

function getTxStatusLabel(status: TxStatusTagStatus) {
  switch (status) {
    case 'pending':
      return 'Pending';
    case 'abort_by_post_condition':
    case 'abort_by_response':
    case 'problematic_skipped':
      return 'Failed';
    default:
      return status;
  }
}

export const StatusTag = ({ status }: { status: TxStatusTagStatus }) => {
  return (
    <Flex
      alignItems="center"
      gap={1}
      px={1.5}
      py={1}
      bg={getTxStatusBgColor(status)}
      borderRadius="redesign.md"
      role="img"
      aria-label={`Transaction status: ${getTxStatusLabel(status)}`}
    >
      <Icon h={3} w={3} color={getTxStatusIconColor(status)}>
        {getTxStatusIcon(status)}
      </Icon>
    </Flex>
  );
};

export const TransactionTitleCellRenderer = (tx: Transaction | MempoolTransaction) => {
  const txStatus = getTransactionStatus(tx);
  const title = getTxTitle(tx);

  let content = (
    <TxLink txId={tx.tx_id} variant="tableLink">
      <EllipsisText textStyle="text-medium-sm">{title}</EllipsisText>
    </TxLink>
  );

  if (
    tx.tx_status &&
    (txStatus === TransactionStatusEnum.FAILED || txStatus === TransactionStatusEnum.PENDING)
  ) {
    return (
      <Flex alignItems="center" gap={1.5}>
        {content}
        <StatusTag status={tx.tx_status} />
      </Flex>
    );
  }

  return content;
};

export const TxSummaryTitleCellRenderer = (tx: TransactionSummary, direction?: TxDirection) => {
  const title = getV3TxTitle(tx, direction);
  const content = (
    <TxLink txId={tx.tx_id} variant="tableLink">
      <EllipsisText textStyle="text-medium-sm">{title}</EllipsisText>
    </TxLink>
  );

  // The v3 feed is confirmed-only, so there's no PENDING branch (unlike the v1 renderer above).
  if (getV3TxStatus(tx.status) === TransactionStatusEnum.FAILED) {
    return (
      <Flex alignItems="center" gap={1.5}>
        {content}
        <StatusTag status={tx.status} />
      </Flex>
    );
  }

  return content;
};

export const MempoolTxSummaryTitleCellRenderer = (
  tx: MempoolTransactionSummary,
  direction?: TxDirection
) => {
  const title = getV3MempoolTxTitle(tx, direction);
  const content = (
    <TxLink txId={tx.tx_id} variant="tableLink">
      <EllipsisText textStyle="text-medium-sm">{title}</EllipsisText>
    </TxLink>
  );

  // Mempool summaries are pending (or dropped); surface the status alongside the title.
  return (
    <Flex alignItems="center" gap={1.5}>
      {content}
      <StatusTag status={tx.status} />
    </Flex>
  );
};

export const EventsCellRenderer = (tx: Transaction | MempoolTransaction | TransactionSummary) => {
  const eventCount = 'event_count' in tx ? tx.event_count : 0;

  if (eventCount === 0) {
    return (
      <Text textStyle="text-regular-sm" color="textSecondary">
        -
      </Text>
    );
  }

  return (
    <TxLink txId={tx.tx_id} variant="tableLink">
      <Flex
        alignItems="center"
        gap={1.5}
        p={2}
        bg="surfacePrimary"
        w="fit-content"
        borderRadius="redesign.sm"
        _groupHover={{
          bg: 'surfaceTertiary',
        }}
      >
        <Text color="textPrimary" textStyle="text-regular-xs" fontFamily="var(--font-matter-mono)">
          {'event_count' in tx ? tx.event_count : 0}
        </Text>
        <Icon h={3} w={3} color="iconSecondary">
          <ArrowRight />
        </Icon>
      </Flex>
    </TxLink>
  );
};
