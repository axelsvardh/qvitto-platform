# 020: Store amounts as integer öre

Owner: Axel
Areas: api
Issue: #34

## Why
Constitution §4 says money is stored as integer öre, but every amount in the database is a `Float` in kronor (`Transaction.amount`, `Receipt.total`, `Receipt.vat`, `ReceiptItem.unitPrice`, `ReceiptItem.totalPrice`). Floats can't hold most öre values exactly: `0.1 + 0.2` is `0.30000000000000004`. Matching without a reference compares amounts for equality, so a rounding difference between the card side and the receipt side means a receipt silently never matches. Stripe and Zettle already send whole öre; we divide by 100 and lose the exactness.

This is needed whatever the product direction ends up being, so it's done now, before more data piles up.

## Goal
Every amount is stored and compared as a whole number of öre. Clients don't notice: they still send and read kronor.

## Out of scope
- Changing what clients send or read. The API keeps its kronor fields; moving the apps to öre is a later spec, when the OpenAPI contract arrives (constitution §7).
- The VAT estimate (`vat = amount × 0.25`) in the simulators. It's wrong for a gross amount (25 % VAT is 20 % of the gross), but it's test data and stays as it is. Real receipts bring their own VAT.
- Currencies with other minor units. Everything is SEK today.

## Acceptance criteria
- **AC1**: Every money column in the schema is an integer named `...Ore`, and no `Float` is left.
- **AC2**: Each source saves the right number of öre: Stripe and Zettle minor units as they are, Braintree's kronor string and POS/PSP kronor numbers converted, receipt items included.
- **AC3**: Matching without a reference compares öre, so a float-noisy amount (`0.1 + 0.2`) still matches a receipt of 0.30 kr.
- **AC4**: Every API answer that returns money keeps the kronor fields clients read today (`amount`, `total`, `vat`, `unitPrice`, `totalPrice`) next to the new öre fields.
- **AC5**: An amount that isn't a finite number is refused with 400, and nothing is saved.
- **AC6**: The migration converts existing rows in place: 47.70 kr becomes 4770 öre.

## Data
No new personal data. Existing amounts change representation only.

## Open questions
None.
