# Workplan: Label Incoming Transfers "Receive"

## Task ID
2654

## Problem Statement
On an address page, the transactions table titles every STX transfer "Send X STX", even when the
address is the recipient. The table already knows the transfer is incoming (it shows a down-arrow icon),
so the title should say "Receive X STX" in that case.

## Components Involved
- `src/features/txs-list/utils.ts` - `getV3TxTitle` and `getV3MempoolTxTitle` take an optional `direction`
- `src/common/components/table/table-examples/TxTableCellRenderers.tsx` - the title renderers pass it on
- `src/common/components/table/table-examples/txSummaryColumns.tsx` - the title cell passes the row's `direction`

## Dependencies
None.

## Implementation Checklist
- [x] Add an optional `direction` argument to the v3 title helpers
- [x] Return "Receive X STX" for a transfer whose direction is `in`
- [x] Pass the row's direction from the summary title cell (only address tables set it)
- [x] Add unit tests

## Verification Steps
1. `pnpm test:unit`
2. `pnpm lint`
3. Open an address that has received STX and check the transfer is titled "Receive X STX"

## Decision Authority
- Self-directed: uses the same `direction` as the existing incoming-arrow icon, so title and icon always agree.

## Questions/Uncertainties
### Non-blocking
- Tables that are not tied to one address (home page, transactions page, mempool) keep "Send".

## Acceptable Tradeoffs
- None.

## Status
Completed

## Notes
- The genesis transfer title is unchanged.
- Rebased onto the v3 transaction lists (#2866): the old `AddressTxsTaBleCellRenderers.tsx` is gone, so the
  change moved to the v3 title helpers.
