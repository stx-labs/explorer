import { UTCDate } from '@date-fns/utc';

/** Label shown before each active filter in the search page's "Search results for:" summary. */
export function getKeywordByFilter(filter: string) {
  switch (filter) {
    case 'fromAddress':
      return 'FROM:';
    case 'toAddress':
      return 'TO:';
    case 'endTime':
      return 'BEFORE:';
    case 'startTime':
      return 'AFTER:';
    case 'transactionType':
      return 'TXTYPE:';
    default:
      return '';
  }
}

export function formatTimestamp(value: string) {
  const utcDate = new UTCDate(Number(value) * 1000);
  const month = utcDate.getUTCMonth();
  const day = utcDate.getUTCDate();
  const year = utcDate.getUTCFullYear();
  if (isNaN(month) || isNaN(day) || isNaN(year)) return 'invalid date';
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function formatTransactionType(value: string) {
  if (value.includes(',')) {
    return value
      .split(',')
      .map(type => type.trim())
      .join(', ');
  }
  return value;
}

export const filterToFormattedValueMap: Record<string, (value: string) => string> = {
  fromAddress: (value: string) => value,
  toAddress: (value: string) => value,
  endTime: formatTimestamp,
  startTime: formatTimestamp,
  transactionType: formatTransactionType,
};
