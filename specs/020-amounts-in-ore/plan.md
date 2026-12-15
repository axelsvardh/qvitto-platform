# 020: Plan

## Today
- `services/api/prisma/schema.prisma`: `Transaction.amount`, `Receipt.total`, `Receipt.vat`, `ReceiptItem.unitPrice`, `ReceiptItem.totalPrice` are `Float`, in kronor.
- Writers: `stripeWebhook.js` and `zettleWebhook.js` divide minor units by 100; `braintreeWebhook.js` `parseFloat`s a kronor string; `transactions.js`, `receipts.js`, `devPayments.js`, `braintreeCharge.js` and `prisma/seed.js` store kronor from the request.
- `matchingService.js` compares `amount` and `total` with `=`.
- The customer app (`apps/customer/hooks/useReceipts.js`) reads `amount`, `receipt.vat` and `items[].totalPrice` in kronor.

## Changes
1. **`prisma/schema.prisma` + migration `20261215000000_amounts_in_ore`**: rename each column to `...Ore` and change it to `INTEGER` with `ROUND(x * 100)`, in place. *(AC1, AC6)*
2. **`src/utils/money.js`** (new): `toOre` (throws on non-numbers), `fromOre`, `formatAmount`, and `withKronor`, which adds the kronor fields next to the öre ones on any row tree. *(AC2, AC4, AC5)*
3. **Every writer** listed above stores öre via `toOre`, or the provider's minor units as they are. *(AC2, AC5)*
4. **`matchingService.js`**: compares `amountOre` with `totalOre`; push text uses `formatAmount`. *(AC3)*
5. **Every handler that returns money** wraps the answer in `withKronor`. *(AC4)*

## How the ACs are proven
- **AC1–AC5:** tests `AC1: ...` to `AC5: ...` in `services/api/test/money.test.js`.
- **AC6:** CI's `Migrations` job applies every migration to an empty database and checks the schema matches. The data conversion was checked by hand on Postgres 16: rows inserted under the old schema (47.7 kr, item 15.9 × 3) came out as 4770 and 1590/4770 öre after `migrate deploy`. Seed data and a real `0.1 + 0.2` PSP payment against a POS receipt of 0.30 kr also matched end to end on that database.

## Rollout and rollback
- Staging runs `prisma migrate deploy` before starting, so the columns convert on the first deploy. No env vars change.
- **Rollback:** reverting the PR does not undo the migration. To roll back, revert the PR *and* add a migration that renames the columns back and converts with `x / 100.0` to `DOUBLE PRECISION`. Staging holds only test data, so re-seeding is also fine.

## Risks
- A client that sends a non-number amount now gets 400 instead of a stored `NaN`. That's intended.
- Values with more than two decimals are rounded to the nearest öre on the way in.
