# FileSure company story

Open this folder in VS Code with Node.js 20 or later. Run the default build task with Ctrl+Shift+B (Cmd+Shift+B on macOS), then open http://127.0.0.1:3000. The equivalent terminal command is `node serve.mjs`. Run `node --test model.test.mjs` for the data checks. No install or build step is needed.

## Project structure

- `dist/` is the hand-written static site. Deploy the entire directory on a static host with support for JavaScript modules. Opening index.html directly from disk will prevent fetching the JSON in most browsers.
- `filings.json` is the unchanged fictional data source. Replace it with a file of the same structure to regenerate the report on reload. Do not publish private records.
- `model.mjs` validates the input, groups filings by Indian financial year, resolves duplicate IDs and revisions, converts amounts into INR and returns a list of issues.
- `app.mjs` derives the narrative, milestones, timeline, audit notes, CSV and print output. Filing details render when opened.
- `chart.mjs` draws the same selected accounts as an accessible SVG chart and table. Revenue uses the left axis and profit the right. Zero aligns on both. On narrow screens, year labels show the end year. The local Inter typeface is distributed under the SIL Open Font License.

## Interpretation

Financial statements and annual returns use the declared financial year. Other records use the date filed when the year is absent. The report removes identical repeats after date normalisation, excludes conflicting IDs and prioritises the latest explicitly revised accounts. The original documents remain in the source file.

A missing account is a gap. A positive neighbouring revenue more than ten times the current amount on both sides triggers a review flag. That rule cannot determine the correct unit. No substitution or year-on-year rate is used. A repayment before the first registration with the same lender and amount is flagged without inferring a remaining balance. The available filings cannot prove compliance or a missed legal deadline.

## Verification

Tests cover the original numbers, reversed order, duplicates, conflicting IDs, missing and revised accounts, unknown units, impossible dates, empty or invalid inputs and 57,000 repeated records. For a visual review, check a narrow phone and a wide desktop, switch units, open the table, inspect FY 2020–21 and FY 2023–24, reverse the timeline, and compare the print and CSV exports with the source.
