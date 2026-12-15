# Money, discount, tax and date rules

All prices and persisted totals are integer CAD cents. Form decimal text is parsed digit by digit using `BigInt`; quantities have at most three decimal places and are converted to integer thousandths. A unit price is non-negative. A quantity must be greater than zero. Percentages are integer basis points: 1,000 means 10.00%. Monetary results are limited to CAD 90,000,000,000.00 (9,000,000,000,000 cents); overflows are rejected.

The browser calculator (`src/lib/domain/money.ts`) gives an immediate preview. PostgreSQL independently recalculates authoritative totals in the quote transaction. The BFF never trusts submitted totals. The PDF renders a persisted version, so it uses the same recorded totals and tax snapshot as the screen.

## One rounding and application order

1. For each line, multiply quantity by integer unit-price cents and round to integer cents, half-up.
2. Apply that line's discount to its rounded extension. A fixed discount is cents; a percentage is basis points and rounds half-up to cents. The fixed discount cannot exceed its line extension.
3. Sum gross line extensions as `subtotal_cents`, and separately sum `line_discount_cents`.
4. Apply the single global discount to `subtotal_cents - line_discount_cents`. Round percentage discounts half-up. Reject a fixed discount above the available base.
5. Set `net_cents = subtotal_cents - line_discount_cents - discount_cents`.
6. For each configured tax, multiply net by its basis-point rate and round half-up independently. Taxes do not compound; all use the same net base. Sum as `tax_cents`.
7. Set `total_cents = net_cents + tax_cents`. A requested deposit cannot exceed total.

A `none` discount must have zero value. Rates must be between zero and 10,000 basis points, inclusive. A version supports at most 100 lines and five taxes. Tax names and rates are copied to that version. The demo's example rate is fictional and requires verification; it is not tax advice.

The owner-review threshold uses the same rounding boundary. Compare total rounded line and global discount cents against `halfUp(gross subtotal cents × organization limit basis points ÷ 10,000)`. Also require review whenever the nominal global percentage exceeds the configured limit. Do not compare an unrounded effective discount ratio with the threshold: the required 10% example rounds 38.985 to 38.99, which is slightly above 10% as a raw ratio but is still exactly the permitted rounded 10% discount. A required owner review must come from a different authenticated actor than the discount requester.

Required reproducible example:

| Step | Integer cents | CAD |
| --- | ---: | ---: |
| 3 × 129.95 | 38,985 | 389.85 |
| Global 10% discount, half-up | 3,899 | 38.99 |
| Net | 35,086 | 350.86 |
| Fictional 5% test tax, half-up | 1,754 | 17.54 |
| Total | 36,840 | 368.40 |

No accounting operations use floating-point fractional arithmetic. Conversion to a JavaScript number divided by 100 occurs only at the final `Intl.NumberFormat` presentation boundary, after exact calculations have completed and safe-integer limits are checked.

## Versioning and concurrency

Each saved draft uses the current version's `row_version` as `expected_version`. A stale value is a recoverable conflict. An edit after delivery creates a new numbered draft and preserves the former sent version; customer approval must identify the current version and validate its expiry inside the same database transaction. Idempotency keys are stable across retries for requests, payments and other confirmation operations.

## UTC and operating dates

Instants are stored in UTC as `timestamptz`. Organization scheduling and date-only quote validity use an IANA time zone, initially `America/Vancouver`. A proposal remains valid through the stated local calendar day; it expires when the organization's operational date becomes later than `valid_until`. It does not expire at UTC midnight.

`operationalDate` obtains calendar components using `Intl.DateTimeFormat` with an explicit time zone. Adding calendar days does not assume that every local day has 24 hours. Tests cover the Vancouver spring transition, the repeated autumn hour, and both expiry boundaries. Scheduling inputs require an explicit UTC offset or `Z`; ambiguous offset-free local instants are rejected.

British Columbia adopted permanent year-round daylight time after the March 8, 2026 spring transition ([official provincial guidance](https://www2.gov.bc.ca/gov/content/governments/celebrating-british-columbia/daylight-saving-time), verified October 28, 2026). Therefore the autumn-repeat regression uses November 2025; a separate 2026 regression expects Vancouver to remain UTC−07:00. Keep Node/ICU, browsers and PostgreSQL zone data current and verify their agreement before release. This application does not hard-code a perpetual seasonal UTC offset.
