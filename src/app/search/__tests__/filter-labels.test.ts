import { formatTimestamp, formatTransactionType, getKeywordByFilter } from '../filter-labels';

describe('getKeywordByFilter', () => {
  test('labels each transaction filter', () => {
    expect(getKeywordByFilter('fromAddress')).toBe('FROM:');
    expect(getKeywordByFilter('toAddress')).toBe('TO:');
    expect(getKeywordByFilter('endTime')).toBe('BEFORE:');
    expect(getKeywordByFilter('startTime')).toBe('AFTER:');
    expect(getKeywordByFilter('transactionType')).toBe('TXTYPE:');
    expect(getKeywordByFilter('other')).toBe('');
  });
});

describe('formatTimestamp', () => {
  test('formats unix seconds as a UTC date', () => {
    expect(formatTimestamp('1689983999')).toBe('2023-07-21');
  });

  test('reports an unparseable value', () => {
    expect(formatTimestamp('abc')).toBe('invalid date');
  });
});

describe('formatTransactionType', () => {
  test('returns a single type unchanged', () => {
    expect(formatTransactionType('token_transfer')).toBe('token_transfer');
  });

  test('separates multiple types with a comma and space', () => {
    expect(formatTransactionType('token_transfer,contract_call')).toBe(
      'token_transfer, contract_call'
    );
  });
});
