# Catalog Check

A local product feed validator for gaming peripherals. Serve this directory with `python3 -m http.server 8080` and open http://localhost:8080. After loading the example, the browser handles all edits and exports locally. Reloading resets the sample.

## Reproduce the audit

1. Start with the eight fictional rows from `sample.json`. Five rows are held, two unique products are ready, and one duplicate is merged.
2. Select **Held only**. Rows 2 and 3 refer to the same monitor because whitespace and case are normalized. Price disagreement holds both records. Select row 3, preview row 2’s $349 price, then apply. Check that rows 2 and 3 are released and D-27 becomes the third ready SKU. Undo restores the original price and both holds.
3. Correct row 4 qty to 2, row 5 spec to 240 Hz and row 6 price to 79.99. The sample resolves to six unique products. These values are fixtures. Check an authoritative source before editing real data.
4. Export the audit. The products array contains only accepted normalized records. The report includes one entry per input row with a one-based row number and issue messages.

## Draft review

A preview copies one normalized field into the selected supplier’s format, keeping unrelated fields intact. For example, 34,900 ERP cents become the shop price string `349.00`. The editor also accepts manual JSON changes. Every draft is checked against the entire batch because changing a SKU can release one group and block another. Review the rows entering or leaving hold and the SKUs added, removed or updated before applying.

The comparison shows applied values until you save. Export and navigation are disabled while a draft is open. Discard returns to the applied row. Undo reverses applied edits one at a time in this tab. Replacing or resetting the batch clears undo history.

## Design

The shop feed supplies decimal USD and the ERP feed supplies cents. Dollar strings are parsed as digits to avoid floating-point rounding. Numeric JSON tokens are interpreted by the browser before validation, so use strings to preserve their exact spelling. SKU is the case-insensitive key. The validator groups every matching row and withholds the group on any error or disagreement. Category limits are illustrative business rules. The engine performs no online lookups and does not guess which side of a conflict is correct.

## Development

Run `npm test` on Node 24 to exercise the shipped JavaScript. After editing engine.ts, type-check and rebuild before rerunning tests.

```sh
npx --package typescript tsc --strict --target ES2022 --noEmit engine.ts
npx esbuild engine.ts --format=esm --outfile=engine.js
npm test
```
