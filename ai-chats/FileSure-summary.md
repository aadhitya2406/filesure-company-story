# FileSure project conversation

**Condensed backup prepared from the conversation.** Replace this file with the full browser-extension export for submission.

## Design and data audit

**User** — Help business owners, CAs and lawyers understand a fictional company's filings within a minute. Compare three approaches, then combine a dashboard with a storytelling timeline.

**Assistant** — Compared a timeline, a financial dashboard and a due diligence briefing. Proposed an overview, interactive financial charts, milestones, expandable history and evidence behind warnings. The 19 records represent 18 filing IDs. Retain the original units, count S1081 once, select revised S1171, leave FY 2020–21 blank, flag S1239 and leave loan status unresolved.

## Architecture and review

**User** — Compare vanilla JavaScript, React and backend options. Keep the dashboard data-driven. Review the existing FileSure ZIP without changing the design.

**Assistant** — Recommended modular vanilla JavaScript. The implementation loads JSON in app.mjs, reconciles it in model.mjs and renders a custom SVG chart in chart.mjs. Keep the SVG and separate financial calculations, storytelling and user interactions as the application grows.

## Reproducing and fixing a duplicate detection bug

**User** — Change only one S1081 financial year from 2018-19 to 2018–19 in a test copy. Show the actual result first. Then normalise validated years and retain warnings when amounts differ.

**Assistant** — The initial test returned 17 retained filings and no S1081 accounts. Validation accepted both dashes but duplicate comparison retained the raw strings. Updated the processed row to use fy(year) after validation. The source JSON stayed unchanged. Both new regression tests and all six existing tests passed.

---
# FileSure — Production readiness review

*Chat export · Condensed final review of the build containing the financial-year normalisation fix.*

## User

Conduct a final review of the application as if it were going into production at FileSure. Check mobile responsiveness, accessibility, financial accuracy, empty inputs, malformed JSON and large datasets. Separate verified results from assumptions and clearly mention anything you could not test.

## Assistant

**Release recommendation — Proceed with internal demonstrations using the fictional data. Hold general production deployment.** Three reproduced issues deserve attention first.

| Issue | Evidence | Recommended acceptance test |
|---|---|---|
| Conflicting accounts with different IDs | Two unmarked versions for one year resulted in the later version being presented as definitive. | Withhold disputed figures and flag both records unless the revision history resolves the conflict. Test both input orders. |
| Keyboard access at 320px | The table overflowed its container by 14px. axe-core flagged the scrollable region `#numbers` as lacking keyboard focus. | Give the region a name and visible focus. Verify keyboard users can reach every column. |
| Slow timeline expansion | Expanding 10,000 distinct records in one year took 10.18 seconds locally. | Render 25–50 records initially, support loading more and retest keyboard navigation, expansion and printing. |

### Verified results

**Regression tests.** All eight Node.js tests passed in 960.48 ms. The S1081 test retained one filing when the financial years differed only by a hyphen versus an en dash. Different revenue or profit still triggered the conflict warning. This protection applies to duplicate IDs. Different IDs for one reporting year remain a separate reconciliation problem.

**Responsive layout.** In Chromium 156 with Playwright mobile and touch emulation, graph and table views had no page-level horizontal overflow at 320, 375, 390, 768 or 1440 CSS pixels. Only the 320px table required internal scrolling. Touch switching worked.

**Accessibility.** axe-core found one issue in the 320px table view and none in the tested 320px graph, wide expanded timeline or export dialog states. Tab reached a chart point and displayed its tooltip. Escape hid the tooltip, Enter expanded a timeline year and Escape dismissed the export dialog. These checks do not establish WCAG conformance.

**Input handling.** An empty file and truncated JSON produced a formatting error. Null and empty objects produced a structure error. Empty filing arrays and arrays containing only null produced separate messages. Each error state offered retry and disabled export. An incorporation-only dataset retained the timeline. A mixed dataset retained the valid account and skipped the invalid record. Rejected records lack individual diagnostics.

### Financial verification

The downloaded CSV agreed with the supplied fictional accounts. Figures below are in rupees. Dashes represent blank CSV fields.

| Financial year | Revenue | Reported profit | Filing | CSV status |
|---|---:|---:|---|---|
| 2016–17 | 18,40,000 | −3,10,000 | S1014 | As filed |
| 2017–18 | 96,40,000 | 4,10,000 | S1042 | As filed |
| 2018–19 | 2,14,70,000 | 18,20,000 | S1081 | As filed |
| 2019–20 | 1,98,30,000 | −22,60,000 | S1129 | As filed |
| 2020–21 | — | — | — | No accounts |
| 2021–22 | 4,12,90,000 | 29,80,000 | S1171 | Updated |
| 2022–23 | 6,38,00,000 | 54,00,000 | S1204 | As filed |
| 2023–24 | 8,91,000 | 77,000 | S1239 | Check unit |
| 2024–25 | 11,24,60,000 | 1,02,30,000 | S1266 | As filed |

The model flagged the repayment filed before registration. The records cannot establish outstanding debt. S1239 remained at the reported scale. The missing year stayed blank. A synthetic zero result was described as “₹0 profit” and should read “break-even.”

### Large datasets

The repeated-input test processed 57,000 records that reduced to 18 distinct filings. Separate browser tests concentrated distinct synthetic annual returns in one year.

| Distinct records | Observed initial load | Expansion and layout | Document height after expansion |
|---:|---:|---:|---:|
| 1,000 | 0.44–1.53 s | 1.04 s | 93,576 px |
| 10,000 | 1.12–1.61 s | 10.18 s | 925,092 px |

These are local observations from a deliberately concentrated dataset. They do not predict performance for typical production traffic.

### Source-review risks and assumptions

- The outlier rule needs adjacent years and may miss suspicious endpoints. Loan matching uses lender and amount, which may describe several facilities.
- Normalised rupee amounts retain the original unit label. Separate reported and converted fields to prevent future double conversion.
- Missing accounts receive an informational classification. Give the gap greater prominence and distinguish unavailable records from confirmed non-compliance.
- Redrawing the chart replaces controls and could interrupt focus. Company-specific metadata also remains in the HTML.
- The demonstration assumes the JSON can be distributed to visitors. Review access controls before using confidential records.

### Unverified areas

Physical iOS and Android devices, Safari, Firefox, landscape layouts, large text, 200–400% zoom, screen readers, full keyboard order, visual regression, print and PDF output, spreadsheet compatibility, low-end hardware, constrained networks, peak memory, realistic multi-year load, concurrent users, production hosting and security remain unverified. The fictional records cannot establish real-world financial accuracy or legal compliance.

### Release plan

1. Resolve ambiguous account selection, strengthen anomaly and loan checks, and add financial regression tests.
2. Fix table focus, limit initial timeline rendering and repeat accessibility and performance checks.
3. Verify physical devices, browser compatibility, export formats, deployment controls and independent financial review before general release.

The review made no changes to application source files or visual design.
