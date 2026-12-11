# Implementation Plan: Expense & Budget Visualizer

## Overview

Build the app in eight sequential groups: HTML skeleton → CSS + theming → data/localStorage layer → input form & validation → transaction list & delete → total balance → pie chart → three optional features (sort, spending limit, dark/light mode). No test files are created.

## Tasks

- [x] 1. HTML Structure
  - [x] 1.1 Create `index.html` with `<!DOCTYPE html>`, correct `lang` attribute, viewport meta tag, and charset meta tag
    _Requirements: 1.1_
  - [x] 1.2 Add CDN `<link>` tags for Google Fonts (Source Serif 4, Instrument Sans) and `<link rel="stylesheet" href="css/style.css">` in `<head>`
    _Requirements: 4.1_
  - [x] 1.3 Add CDN `<script>` tag for Chart.js (defer) and `<script src="js/script.js" defer>` in `<head>`
    _Requirements: 4.1_
  - [x] 1.4 Create `<body data-theme="light">` with an `.app` wrapper; add `<header>` containing the brand wordmark cell, spacer, and `#themeToggle` icon button with `aria-label`
    _Requirements: 8.1_
  - [x] 1.5 Add `<section id="balanceSection">` with `#totalBalance`, `#limitWarning` (hidden), `#limitStatus`, and `#limitControls` row (`#limitInput` + `#limitBtn`)
    _Requirements: 3.1, 7.1_
  - [x] 1.6 Add `<main class="ledger">` with three `<section class="ledger__col">` children: `#formSection`, `#chartSection`, `#listSection`
    _Requirements: 1.1, 2.1, 4.1_
  - [x] 1.7 Build the input form inside `#formSection`: fields for `#itemName`, `#amount`, `#category` (Food/Transport/Fun options), `#formError` paragraph (hidden, `role="alert"`), and submit button
    _Requirements: 1.1, 1.2, 1.3_
  - [x] 1.8 Build the chart section inside `#chartSection`: `<canvas id="expenseChart">` with `aria-label`, `#chartEmpty` placeholder (hidden), and `<ol id="categoryBars">` for step bars
    _Requirements: 4.1, 4.3_
  - [x] 1.9 Build the list section inside `#listSection`: sort controls row (`#sortSelect` with Default / Amount ↑ / Amount ↓ / Category A–Z options), `<ul id="transactionList">`, and `#listEmpty` empty-state paragraph (hidden)
    _Requirements: 2.1, 2.4, 6.1_

- [x] 2. CSS Layout and Theming
  - [x] 2.1 Create `css/style.css`; declare all CSS custom properties on `:root` (colour tokens, font variables, spacing tokens, radius and easing tokens)
    _Requirements: 8.2_
  - [x] 2.2 Add `[data-theme="dark"]` overrides for all colour custom properties
    _Requirements: 8.2_
  - [x] 2.3 Style the app header: 52px height, `surface` background, 1px `hairline` bottom border, flex layout, cell dividers
    _Requirements: 8.1_
  - [x] 2.4 Style the hero / balance section: flex column on mobile, flex row with `space-between` on ≥768px, dusk glow radial gradient in top-right
    _Requirements: 3.1_
  - [x] 2.5 Style `.ledger`: single-column stack on mobile with horizontal hairlines; 2-column CSS grid on ≥768px; 3-column `1fr 1fr 1.3fr` grid on ≥1024px with vertical hairlines between columns
    _Requirements: 2.1_
  - [x] 2.6 Style the floating sheet at ≥1140px: `max-width: 1080px`, centered, `border-radius: 2px`, sheet drop-shadow, dusk gradient page background on `body`
    _Requirements: NFR-3_
  - [x] 2.7 Style all form elements: `.field` base (40px height, `surface` fill, 1px `hairline` border, 4px radius), `.field--compact` (32px), field labels above inputs, focus state, error state
    _Requirements: 1.1_
  - [x] 2.8 Style buttons: `.btn--primary`, `.btn--ghost`, `.icon-btn`; include hover, active, and focus-visible states for each
    _Requirements: 1.4, 2.3_
  - [x] 2.9 Style transaction rows (`.tx`): grid layout `8px 1fr auto auto`, 12px vertical padding, no dividers; `.tx__swatch` (8×8px square); category hue mapping via `data-category` CSS attribute selectors
    _Requirements: 2.1_
  - [x] 2.10 Style the transaction list scroll container: `max-height: 320px` (≥1024px: 420px), `overflow-y: auto`, `scrollbar-gutter: stable`
    _Requirements: 2.1_
  - [x] 2.11 Style step bars (`.step-bars`, `.step-bar`): 3-column equal grid with hairline dividers, 96px bar zone, bar height driven by `--share` CSS variable, bottom-aligned, Figure M serif figure above, Label-caps below, diagonal hatch fill
    _Requirements: 4.4_
  - [x] 2.12 Style the status pills (`.pill--neutral`, `.pill--warning`): `border-radius: 999px`, meta typography, respective background and text colours, inline icon alignment for warning pill
    _Requirements: 7.2, 7.3_
  - [x] 2.13 Add `@media (prefers-reduced-motion: reduce)` to set all transition and animation durations to `0ms`
    _Requirements: NFR-2_
  - [x] 2.14 Verify no horizontal scroll at 320px viewport width; confirm readable typography at 768px, 1024px, and 1140px breakpoints
    _Requirements: NFR-3_

- [x] 3. Data Layer and Local Storage
  - [x] 3.1 Create `js/script.js`; declare the three `LS_*` key constants and the three state variables (`transactions`, `spendingLimit`, `sortKey`)
    _Requirements: 5.1, 5.2_
  - [x] 3.2 Implement `formatRupiah(amount)` using `toLocaleString('id-ID')` to produce dot-separated thousands with `Rp ` prefix
    _Requirements: 2.1, 3.1_
  - [x] 3.3 Implement `loadState()`: read and JSON-parse `ebv_transactions` (try/catch, fall back to `[]`), parse `ebv_limit` (default 0), read `ebv_theme` (default `'light'`); apply theme immediately to `document.body.dataset.theme`
    _Requirements: 5.2, 5.3, 7.4, 8.3_
  - [x] 3.4 Implement `saveTransactions()`: JSON-stringify and write `transactions` to `localStorage`; wrap in try/catch
    _Requirements: 5.1_
  - [x] 3.5 Implement the startup sequence inside `DOMContentLoaded`: call `loadState()`, then `render()`, then `wireEvents()`
    _Requirements: 5.2, 7.4, 8.3_

- [x] 4. Input Form and Validation
  - [x] 4.1 Implement form `submit` handler: read and trim `#itemName`, `#amount`, `#category`; run validation checks in order (empty name → empty amount → non-positive amount → empty category); display the first failing message in `#formError` and return early
    _Requirements: 1.2, 1.3_
  - [x] 4.2 On successful validation: hide `#formError`, call `addTransaction(name, amount, category)`, then reset all three form fields
    _Requirements: 1.4, 1.5_
  - [x] 4.3 Implement `addTransaction(name, amount, category)`: generate a unique id (`crypto.randomUUID()` with `Date.now().toString()` fallback), push the new object onto `transactions`, call `saveTransactions()`, then call `render()`
    _Requirements: 1.4, 5.1_

- [x] 5. Transaction List and Delete
  - [x] 5.1 Implement `getSortedTransactions()`: return a shallow copy of `transactions` ordered by `sortKey` (`none` = insertion order, `amount-asc`, `amount-desc`, `category` = alphabetical)
    _Requirements: 6.1, 6.2, 6.3_
  - [x] 5.2 Implement `renderList()`: show `#listEmpty` and clear the list when empty; otherwise hide `#listEmpty` and build `<li>` elements (using `textContent` for user-supplied strings) with swatch, name, meta, amount, and delete button (`data-id`, `aria-label`)
    _Requirements: 2.1, 2.2, 2.4_
  - [x] 5.3 Implement `deleteTransaction(id)`: filter `transactions` to remove the matching id, call `saveTransactions()`, then call `render()`
    _Requirements: 2.3, 5.1_
  - [x] 5.4 Wire delegated click listener on `#transactionList`: on click matching `.tx__delete`, extract `data-id` and call `deleteTransaction(id)`
    _Requirements: 2.3_
  - [x] 5.5 Wire `change` listener on `#sortSelect`: update `sortKey` and call `render()`
    _Requirements: 6.2_

- [x] 6. Total Balance Display
  - [x] 6.1 Implement `renderTotal()`: reduce `transactions` to a sum; write the formatted figure to `#totalBalance` using `<span class="currency">Rp</span>` markup and `toLocaleString('id-ID')` for the number
    _Requirements: 3.1, 3.2_
  - [x] 6.2 Add over-limit logic to `renderTotal()`: if `spendingLimit > 0` and `total > spendingLimit`, add `.over-limit` to `#totalBalance`, show `#limitWarning` with "Over budget by Rp X", hide `#limitStatus`; otherwise remove `.over-limit`, hide `#limitWarning`, show `#limitStatus` ("No limit set" or "Rp X left of Rp Y")
    _Requirements: 7.2, 7.3_

- [x] 7. Pie Chart
  - [x] 7.1 Implement `renderChart()`: aggregate `transactions` into `{ Food, Transport, Fun }` totals; call `renderStepBars(totals)`; guard with `if (typeof Chart === 'undefined') return`
    _Requirements: 4.1, 4.3_
  - [x] 7.2 Handle the empty state in `renderChart()`: if all totals are 0, destroy any existing `chartInstance`, show `#chartEmpty`, hide the canvas, and return
    _Requirements: 4.3_
  - [x] 7.3 Handle the non-empty state in `renderChart()`: hide `#chartEmpty`, show the canvas; destroy existing `chartInstance`; read the three `--cat-*` colour values from `getComputedStyle(document.body)` and read `--canvas` for `borderColor`; create a new `Chart` instance (type `'pie'`, legend disabled, tooltip using `formatRupiah`, `borderWidth: 2`, `responsive: true`)
    _Requirements: 4.1, 4.2, 4.4_
  - [x] 7.4 Implement `renderStepBars(totals)`: compute `maxTotal = Math.max(...Object.values(totals), 1)`; build one `<li class="step-bar" data-category="…">` per category with `style="--share: X"`, serif figure markup, and label-caps span; replace `#categoryBars` contents
    _Requirements: 4.4_
  - [x] 7.5 Wire `render()` as the top-level function that calls `renderTotal()`, `renderList()`, and `renderChart()` in sequence
    _Requirements: 1.4, 2.3, 3.2_

- [x] 8. Optional Feature A — Sort Transactions
  - [x] 8.1 Confirm `#sortSelect` options and the `change` listener are in place (tasks 1.9 and 5.5); verify that each sort option reorders the rendered list without altering the stored array
    _Requirements: 6.1, 6.2, 6.3_

- [x] 9. Optional Feature B — Spending Limit
  - [x] 9.1 Implement `setSpendingLimit(value)`: parse input as a float; if `isNaN` or `<= 0`, show an inline error near the limit field and return; otherwise set `spendingLimit`, write to `localStorage`, and call `render()`
    _Requirements: 7.1, 7.5_
  - [x] 9.2 Wire click listener on `#limitBtn` (and Enter keypress on `#limitInput`) to call `setSpendingLimit()`
    _Requirements: 7.1_
  - [x] 9.3 Confirm that `loadState()` restores `spendingLimit` and that the first `render()` applies the warning check immediately on page load
    _Requirements: 7.4_

- [x] 10. Optional Feature C — Dark / Light Mode Toggle
  - [x] 10.1 Implement `toggleTheme()`: flip `document.body.dataset.theme` between `'light'` and `'dark'`; write to `localStorage`; swap the toggle button's inline SVG (moon ↔ sun) and its `aria-label`; call `render()` so the chart re-reads theme CSS colour variables
    _Requirements: 8.2, 8.4_
  - [x] 10.2 Wire click listener on `#themeToggle` to call `toggleTheme()`
    _Requirements: 8.1_
  - [x] 10.3 Confirm that `loadState()` reads `ebv_theme` and applies it to `document.body.dataset.theme` before `render()` is called, so there is no flash of the wrong theme on reload
    _Requirements: 8.3_

## Notes

- No test files, test tasks, or test setup are created (per project constraints).
- Optional tasks are marked `- [ ]`; they must be implemented (all three are required by the brief).
- The dependency graph lists leaf subtasks only; parent headings (1–10) group them for readability.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2", "1.3", "1.4", "1.5", "1.6", "1.7", "1.8", "1.9"] },
    { "id": 1, "tasks": ["2.1", "2.2", "2.3", "2.4", "2.5", "2.6", "2.7", "2.8", "2.9", "2.10", "2.11", "2.12", "2.13", "2.14", "3.1", "3.2", "3.3", "3.4", "3.5"] },
    { "id": 2, "tasks": ["4.1", "4.2", "4.3", "5.1", "5.2", "5.3", "5.4", "5.5", "6.1", "6.2", "7.1", "7.2", "7.3", "7.4", "7.5"] },
    { "id": 3, "tasks": ["8.1", "9.1", "9.2", "9.3", "10.1", "10.2", "10.3"] }
  ]
}
```
