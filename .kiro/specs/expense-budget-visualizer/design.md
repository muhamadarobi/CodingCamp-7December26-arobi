# Design Document

## Overview

The Expense & Budget Visualizer is a zero-dependency single-page web app built with HTML, CSS, and vanilla JavaScript. It runs entirely in the browser — no server, no build step, no package manager. Three files ship: `index.html`, `css/style.css`, and `js/script.js`. Chart.js and the two web fonts (Source Serif 4, Instrument Sans) are loaded from CDNs.

**Visual direction:** "The Dusk Ledger" — an editorial cash book derived from the *Daily Spending* reference: serif display and figures, sans UI text, hairline-divided columns, hatched step-bars, a near-monochrome plum palette with one ember accent. Full rules in [Visual Design System](#visual-design-system).

**Key architectural decision:** a single `render()` function is the sole driver of UI state. Every mutation (add transaction, delete transaction, change sort, set limit, toggle theme) ends by calling `render()`, which rebuilds the transaction list, recalculates the total balance, and redraws the pie chart in one pass. This keeps state management trivial and eliminates partial-update bugs.

---

## Architecture

```mermaid
flowchart TD
    subgraph index.html
        HTML[Markup + CDN script tags]
    end

    subgraph css/style.css
        CSS[Layout · Typography · Themes · Responsive]
    end

    subgraph js/script.js
        LS[Local Storage Layer<br/>load · save · key constants]
        STATE[In-memory State<br/>transactions · spendingLimit · theme · sortKey]
        LOGIC[Business Logic<br/>addTransaction · deleteTransaction<br/>setLimit · setSort · toggleTheme]
        RENDER[render()<br/>renderList · renderTotal · renderChart]
        EVENTS[Event Listeners<br/>form submit · delete clicks<br/>sort change · limit input · theme toggle]
    end

    HTML -->|loads| CSS
    HTML -->|loads| js/script.js
    HTML -->|CDN| ChartJS[Chart.js]
    EVENTS --> LOGIC
    LOGIC --> LS
    LOGIC --> STATE
    STATE --> RENDER
    RENDER --> ChartJS
```

The page has no routing. All interaction is in-page DOM events wired in `js/script.js` after `DOMContentLoaded`.

---

## File Structure

```
index.html          ← page shell, CDN <script> for Chart.js, <script src="js/script.js">
css/
  style.css         ← all styles, CSS custom properties for theming
js/
  script.js         ← all logic, state, rendering
```

No other files are created.

---

## HTML Structure (`index.html`)

The markup mirrors the "Dusk Ledger" layout (see [Visual Design System](#visual-design-system)): a cell-divided header, an editorial hero with the balance on the right, then three hairline-separated columns (form · chart · list). On mobile the same DOM order simply stacks.

```html
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <!-- Fonts via CDN (no local font files, respects folder rules) -->
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet"
        href="https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;500;600&family=Source+Serif+4:opsz,wght@8..60,400;8..60,500&display=swap">
  <link rel="stylesheet" href="css/style.css">
</head>

<body data-theme="light">              <!-- theme attribute drives CSS variable switching -->
  <div class="app">                     <!-- the "sheet": full-bleed on mobile, floating card ≥1140px -->

    <header class="app-header">
      <div class="app-header__cell app-header__brand">Expense &amp; Budget</div>
      <div class="app-header__spacer"></div>
      <div class="app-header__cell">
        <button id="themeToggle" class="icon-btn" aria-label="Switch to dark mode">…svg…</button>
      </div>
    </header>

    <section class="hero" id="balanceSection">
      <h1 class="hero__title">Expense<br>&amp; Budget</h1>

      <div class="balance">
        <p class="balance__label">Total Spending</p>
        <p id="totalBalance" class="balance__figure"><span class="currency">Rp</span> 0</p>
        <p id="limitStatus" class="pill pill--neutral">No limit set</p>
        <p id="limitWarning" class="pill pill--warning" hidden>
          <span class="pill__icon" aria-hidden="true">…arrow-up svg…</span>
          Over budget by Rp 0
        </p>
        <div id="limitControls" class="limit-controls">
          <label for="limitInput" class="visually-hidden">Spending limit (Rp)</label>
          <input id="limitInput" class="field field--compact" type="number" min="1" placeholder="Set spending limit">
          <button id="limitBtn" class="btn btn--ghost">Set limit</button>
        </div>
      </div>
    </section>

    <main class="ledger">
      <!-- Column 1: input form -->
      <section class="ledger__col" id="formSection" aria-labelledby="formHeading">
        <h2 id="formHeading" class="col-label">New expense</h2>
        <form id="transactionForm" class="form" novalidate>
          <div class="form__field">
            <label for="itemName" class="field-label">Item name</label>
            <input id="itemName" class="field" type="text" placeholder="e.g. Coffee">
          </div>
          <div class="form__field">
            <label for="amount" class="field-label">Amount (Rp)</label>
            <input id="amount" class="field field--figure" type="number" min="1" placeholder="25000">
          </div>
          <div class="form__field">
            <label for="category" class="field-label">Category</label>
            <select id="category" class="field">
              <option value="">Select category</option>
              <option value="Food">Food</option>
              <option value="Transport">Transport</option>
              <option value="Fun">Fun</option>
            </select>
          </div>
          <p id="formError" class="form__error" role="alert" hidden></p>
          <button type="submit" class="btn btn--primary">Add expense</button>
        </form>
      </section>

      <!-- Column 2: chart + category ledger (acts as the chart legend) -->
      <section class="ledger__col" id="chartSection" aria-labelledby="chartHeading">
        <h2 id="chartHeading" class="col-label">By category</h2>
        <div class="chart-frame">
          <canvas id="expenseChart" aria-label="Spending by category pie chart" role="img"></canvas>
          <p id="chartEmpty" class="empty" hidden>No transactions yet</p>
        </div>
        <ol class="step-bars" id="categoryBars">
          <!-- one <li> per category, rendered by renderChart() — see Step Bars component -->
        </ol>
      </section>

      <!-- Column 3: sort + transaction list -->
      <section class="ledger__col ledger__col--wide" id="listSection" aria-labelledby="listHeading">
        <div class="col-head">
          <h2 id="listHeading" class="col-label">Transactions</h2>
          <label class="sort">
            <span class="visually-hidden">Sort transactions</span>
            <select id="sortSelect" class="field field--compact">
              <option value="none">Default</option>
              <option value="amount-asc">Amount ↑</option>
              <option value="amount-desc">Amount ↓</option>
              <option value="category">Category A–Z</option>
            </select>
          </label>
        </div>
        <ul id="transactionList" class="tx-list"></ul>
        <p id="listEmpty" class="empty" hidden>No transactions recorded.</p>
      </section>
    </main>
  </div>
</body>
```

---

## Visual Design System

> Reference: the "Daily Spending" dashboard shot (serif display + serif figures, hairline day columns, hatched step-bars, one orange status pill, dusk-gradient glow). The rules below translate that reference into this app's data (Rupiah, three categories, pie chart, limit, light/dark).

### Overview

**Creative North Star: "The Dusk Ledger"**

A personal cash book read in evening light. Numbers are set like headlines in a calm editorial serif; everything that *operates* (labels, inputs, dates, buttons) is a small, quiet grotesque. Structure comes from hairlines and columns, never from boxes and shadows. Colour stays almost monochrome (cool paper + plum ink); warmth enters only through a soft dusk glow in the top-right corner and a single ember accent that means "pay attention".

The surface is an **Operate** surface: the user records and reviews spending. Expression lives in the type contrast and the hatched bars, not in decoration. Density is moderate: generous air around the hero, tight and scannable inside the columns.

**Key Characteristics:**
- Extreme type contrast: serif display/figures ~4–5× the size of the sans UI text.
- Columns separated by 1px vertical hairlines that run the full height of the ledger.
- Hatched (diagonal-line) bars as the signature data mark; bars touch each other to form a step silhouette.
- Near-monochrome palette; one ember accent reserved for warnings/status.
- Flat surfaces; depth only from the dusk glow and the floating sheet on large screens.

### Design Tokens

Tokens are normative; the prose explains where and why. Implemented as CSS custom properties on `:root` and overridden by `[data-theme="dark"]` on `<body>`.

```yaml
colors:            # light ("Dusk")        # dark ("Night") override
  canvas:          "#F4F4F6"               # "#17141A"
  surface:         "#FBFBFC"               # "#1F1B23"
  ink:             "#141216"               # "#F3EFF4"
  plum-ink:        "#3A1626"               # "#F2C9D6"
  plum-deep:       "#2A0F1B"               # "#FBE3EB"
  text-muted:      "#67616D"               # "#A39CA8"
  hairline:        "#E2E0E5"               # "#322C37"
  hatch-bg:        "#ECEBEE"               # "#241F28"
  hatch-line:      "#D8C6CD"               # "#4A3A44"
  ember:           "#E8622F"               # "#F08A5D"
  ember-tint:      "#FDE4D8"               # "#3A1E14"
  ember-ink:       "#A8401A"               # "#F6A47F"
  glow-lilac:      "#E9D5F0"               # "#3B2A45"
  glow-rose:       "#F6D3DC"               # "#45262F"
  glow-peach:      "#FBDCC8"               # "#4A2C1F"
  cat-food:        "#B07A12"               # "#D9A23A"
  cat-transport:   "#7457A6"               # "#A58BD6"
  cat-fun:         "#C24D72"               # "#E57C9C"

typography:
  display:      { fontFamily: "'Source Serif 4', Georgia, serif", fontSize: "clamp(2.75rem, 2rem + 3.2vw, 4.5rem)", fontWeight: 400, lineHeight: 0.98, letterSpacing: "-0.02em" }
  figure-lg:    { fontFamily: "'Source Serif 4', Georgia, serif", fontSize: "clamp(2.25rem, 1.8rem + 2vw, 3.25rem)", fontWeight: 400, lineHeight: 1, letterSpacing: "-0.015em", fontFeature: "'lnum' 1, 'tnum' 1" }
  figure-md:    { fontFamily: "'Source Serif 4', Georgia, serif", fontSize: "1.75rem", fontWeight: 400, lineHeight: 1.1, letterSpacing: "-0.01em", fontFeature: "'lnum' 1, 'tnum' 1" }
  wordmark:     { fontFamily: "'Instrument Sans', system-ui, sans-serif", fontSize: "0.875rem", fontWeight: 600, lineHeight: 1, letterSpacing: "-0.005em" }
  body:         { fontFamily: "'Instrument Sans', system-ui, sans-serif", fontSize: "0.875rem", fontWeight: 400, lineHeight: 1.35 }
  body-strong:  { fontFamily: "'Instrument Sans', system-ui, sans-serif", fontSize: "0.875rem", fontWeight: 500, lineHeight: 1.35, fontFeature: "'tnum' 1" }
  ui-label:     { fontFamily: "'Instrument Sans', system-ui, sans-serif", fontSize: "0.8125rem", fontWeight: 500, lineHeight: 1.2 }
  meta:         { fontFamily: "'Instrument Sans', system-ui, sans-serif", fontSize: "0.75rem", fontWeight: 400, lineHeight: 1.3 }
  label-caps:   { fontFamily: "'Instrument Sans', system-ui, sans-serif", fontSize: "0.6875rem", fontWeight: 600, lineHeight: 1.2, letterSpacing: "0.06em" }   # uppercase

rounded:
  none: "0px"       # sheet edges on mobile, columns, bars, list rows
  xs:   "2px"       # floating sheet on desktop
  sm:   "4px"       # inputs, buttons, chart frame
  full: "999px"     # status pills, icon dots only

spacing:            # 4px base grid
  3xs: "2px"
  2xs: "4px"
  xs:  "8px"
  sm:  "12px"
  md:  "16px"
  lg:  "24px"
  xl:  "32px"
  2xl: "48px"
  3xl: "64px"

components:
  header:           { height: "52px", padding: "0 {spacing.lg}", backgroundColor: "{colors.surface}" }
  pill-warning:     { backgroundColor: "{colors.ember-tint}", textColor: "{colors.ember-ink}", typography: "{typography.meta}", rounded: "{rounded.full}", padding: "4px 12px 4px 4px", height: "24px" }
  pill-neutral:     { backgroundColor: "{colors.hatch-bg}", textColor: "{colors.text-muted}", typography: "{typography.meta}", rounded: "{rounded.full}", padding: "4px 12px", height: "24px" }
  field:            { backgroundColor: "{colors.surface}", textColor: "{colors.ink}", typography: "{typography.body}", rounded: "{rounded.sm}", padding: "0 {spacing.sm}", height: "40px" }
  field-compact:    { height: "32px", padding: "0 {spacing.xs}", typography: "{typography.meta}" }
  button-primary:   { backgroundColor: "{colors.plum-ink}", textColor: "{colors.canvas}", typography: "{typography.ui-label}", rounded: "{rounded.sm}", padding: "0 {spacing.lg}", height: "40px" }
  button-primary-hover: { backgroundColor: "{colors.plum-deep}" }
  button-ghost:     { backgroundColor: "transparent", textColor: "{colors.plum-ink}", typography: "{typography.ui-label}", rounded: "{rounded.sm}", padding: "0 {spacing.sm}", height: "32px" }
  icon-button:      { size: "52px" }
  tx-row:           { padding: "{spacing.sm} 0" }
  step-bar:         { height: "max 96px", padding: "0 {spacing.sm}" }
```

### Colors

Cool paper and plum ink, with one ember signal and a dusk glow that never touches content.

#### Primary
- **Plum Ink** (`plum-ink`): every money figure (balance, category totals, row amounts in the hero/bars), the primary button, focus borders. It is the "voice" of the ledger: dark enough to read as near-black, warm enough to carry the dusk mood.
- **Plum Deep** (`plum-deep`): hover/pressed state of the primary button only.

#### Secondary — Ember
- **Ember** (`ember`): the status-pill icon dot and the 2px focus outline on buttons. Never used for large fills.
- **Ember Tint** (`ember-tint`) + **Ember Ink** (`ember-ink`): the over-budget pill background and its text (≈5:1 contrast). Ember Ink also colours the balance figure while over the limit and form error text.

#### Category Hues (data only)
- **Ochre** (`cat-food`), **Dusk Violet** (`cat-transport`), **Rosewood** (`cat-fun`): pie slices, step-bar hatching, and the 8px swatch in list rows. Each hue clears 3:1 against `canvas` as a graphical object. These colours never appear on text, buttons or backgrounds.

#### Neutral
- **Cool Paper** (`canvas`): page/sheet background.
- **Surface** (`surface`): header, inputs.
- **Ink** (`ink`): display title, transaction names, body text.
- **Muted Ash** (`text-muted`): meta text (category under the name), labels, placeholders, inactive states (≥4.5:1 on canvas).
- **Hairline** (`hairline`): column dividers, header cell dividers, input borders.
- **Hatch Ground / Hatch Line** (`hatch-bg`, `hatch-line`): neutral hatch for empty/placeholder bars and the neutral pill.
- **Glow Lilac / Rose / Peach**: only inside the Dusk Glow (see Elevation).

#### Named Rules
**The One Ember Rule.** Ember appears only when something needs attention (over budget, error, focus). If a screen is "fine", no ember is visible except a focus ring.

**The Figures Are Plum Rule.** Any Rupiah amount set in the serif is Plum Ink (Ember Ink only when over the limit). Sans-set amounts inside list rows are Ink.

**The Data-Only Hue Rule.** Category colours are for data marks (slices, bars, swatches). They never tint text, borders, or surfaces.

### Typography

**Display / Figure Font:** Source Serif 4 (fallback Georgia, serif) — loaded via Google Fonts CDN, optical size axis on.
**UI / Body Font:** Instrument Sans (fallback system-ui, sans-serif).

**Character:** A calm, slightly literary serif for the things you *read* (the title and every figure) against a compact, precise grotesque for the things you *use*. The contrast in size and voice *is* the hierarchy; weight changes are minimal.

#### Hierarchy

| Role | Font | Weight | Size | Line-height | Tracking | Used for |
|---|---|---|---|---|---|---|
| **Display** | Serif | 400 | `clamp(2.75rem, 2rem + 3.2vw, 4.5rem)` (44→72px) | 0.98 | −0.02em | Hero title "Expense / & Budget", always two lines, left-aligned |
| **Figure L** | Serif | 400 | `clamp(2.25rem, 1.8rem + 2vw, 3.25rem)` (36→52px) | 1.0 | −0.015em | Total Spending balance |
| **Figure M** | Serif | 400 | 1.75rem (28px) | 1.1 | −0.01em | Category totals above step bars |
| **Wordmark** | Sans | 600 | 0.875rem (14px) | 1 | −0.005em | Header brand cell |
| **Label caps** | Sans | 600 | 0.6875rem (11px) | 1.2 | +0.06em, UPPERCASE | Column headings ("NEW EXPENSE", "BY CATEGORY", "TRANSACTIONS"), category name under step bars |
| **UI label** | Sans | 500 | 0.8125rem (13px) | 1.2 | 0 | Field labels, button text |
| **Body** | Sans | 400 | 0.875rem (14px) | 1.35 | 0 | Transaction name, input text, empty states |
| **Body strong** | Sans | 500 | 0.875rem (14px) | 1.35 | 0, tabular nums | Row amounts (right-aligned) |
| **Meta** | Sans | 400 | 0.75rem (12px) | 1.3 | 0 | Category under the row name, pill text, helper/error text, "Total Spending" label |

Scale logic: UI text steps by ~1px (11 → 12 → 13 → 14); the serif jumps (28 → 36–52 → 44–72). Nothing lives between 14px and 28px — that empty band is what makes the figures feel like headlines.

#### Rupiah figure styling
- Serif figures render the prefix smaller: `<span class="currency">Rp</span> 1.250.000` where `.currency { font-size: 0.55em; letter-spacing: 0; margin-right: 0.12em; vertical-align: 0.42em; }` — like the raised "$" in the reference but compact enough for long Rupiah numbers.
- All figures use lining + tabular numerals (`font-variant-numeric: lining-nums tabular-nums`) so totals don't jitter when they update.
- Sans amounts in list rows keep the plain `Rp 25.000` string from `formatRupiah()`.

#### Named Rules
**The Two Voices Rule.** Serif = something to read (title, money). Sans = something to operate (labels, inputs, dates, rows). Never set a button, label or input in the serif; never set a headline figure in the sans.

**The No Middle Size Rule.** No text between 15px and 27px. If something feels like it needs 18px, it is either a figure (go serif 28px+) or a label (stay ≤14px).

**The 11px Floor Rule.** Nothing smaller than 11px, and 11px is only for uppercase label-caps. Meta text is 12px minimum (the reference's 8–9px timestamps are too small to ship).

### Layout

**Spatial model:** a single "sheet" containing a header strip, a hero band, and a ledger of columns divided by full-height 1px hairlines. Spacing follows a 4px grid; the spacing tokens above are the only allowed values.

#### Container & breakpoints

| Viewport | Sheet | Hero | Ledger |
|---|---|---|---|
| **< 768px** (mobile, base) | Full-bleed, `rounded.none`, no outer background | Title, then balance block below it, `gap: lg (24px)` | Columns stack in DOM order (form → chart → list); each separated by a horizontal 1px hairline |
| **768–1023px** (tablet) | Full-bleed | Title left, balance block right (`justify-content: space-between; align-items: flex-start`) | 2-col grid: form │ chart, list spans both columns below |
| **≥ 1024px** (desktop) | Full-bleed | Same as tablet | 3-col grid `1fr 1fr 1.3fr`: form │ chart │ list, vertical hairlines run full ledger height |
| **≥ 1140px** | Floating card: `max-width: 1080px; margin: 2xl auto (48px)`, `rounded.xs`, sheet shadow, dusk-gradient page background | — | — |

No horizontal scroll at 320px. The display title may wrap the balance below it at any width where they would collide.

#### Padding rules (inset)

| Element | Mobile | ≥768px | Token |
|---|---|---|---|
| Header height | 52px | 52px | — |
| Header cell padding (horizontal) | 16px | 24px | `md` → `lg` |
| Sheet side inset (hero) | 16px | 32px | `md` → `xl` |
| Hero top padding (below header) | 24px | 32px | `lg` → `xl` |
| Hero bottom padding (before ledger) | 24px | 24px | `lg` |
| Ledger column padding | 24px 16px | 24px | `lg md` → `lg` |
| Step-bar inner inset (text from hairline) | 12px | 12px | `sm` |
| Field (input/select) | 0 12px, height 40px | same | `sm` |
| Compact field (sort, limit) | 0 8px, height 32px | same | `xs` |
| Primary button | 0 24px, height 40px | same | `lg` |
| Pill | 4px 12px 4px 4px (warning, with icon) / 4px 12px (neutral) | same | `2xs sm` |

#### Gap rules (between siblings)

| Relationship | Gap | Token |
|---|---|---|
| Column label → first content | 16px | `md` |
| Field label → input | 4px | `2xs` |
| Field → next field | 16px | `md` |
| Last field → error / submit button | 24px | `lg` |
| "Total Spending" label → balance figure | 4px | `2xs` |
| Balance figure → status pill | 12px | `sm` |
| Status pill → limit controls | 12px | `sm` |
| Limit input ↔ Set limit button | 8px | `xs` |
| Pill icon ↔ pill text | 8px | `xs` |
| Category figure → top of its bar | 8px | `xs` |
| Step-bar zone → category label caps | 12px | `sm` |
| Chart frame → step-bar zone | 24px | `lg` |
| Transaction row → next row | 0 (rows carry `sm` 12px vertical padding, no dividers) | `sm` |
| Row name → row meta line | 2px | `3xs` |
| Row text ↔ amount ↔ delete | 12px | `sm` |
| Header cells | 0 — separated by 1px hairline, not gap | — |

**Named Rules**

**The Hairline-Not-Gap Rule.** Major regions (header cells, ledger columns) are separated by a 1px hairline with zero gap; spacing lives *inside* the regions as padding. Never put a gutter + border + card between columns.

**The Air Above, Density Below Rule.** The hero gets the big spacing (24–32px+); inside columns, rhythm tightens to 4/8/12/16px. Don't spread column content to fill height.

### Elevation & Depth

Flat by default. Depth comes from two things only:

1. **The Dusk Glow** — a soft gradient in the hero's top-right corner behind the balance block:
   `radial-gradient(60% 120% at 85% 0%, var(--glow-rose) 0%, var(--glow-lilac) 35%, transparent 70%), radial-gradient(40% 80% at 100% 10%, var(--glow-peach), transparent 70%)` at ~70% opacity, plus an optional halftone dot field (`radial-gradient(circle, rgb(232 98 47 / .22) 1px, transparent 1.3px) 0 0 / 6px 6px`, masked with a radial fade) near the balance. It sits behind content and never under body text smaller than 14px. The header picks up the same glow faintly on its right half.
2. **The floating sheet (≥1140px only)** — `box-shadow: 0 24px 64px -16px rgb(58 22 38 / .22)` over a page background of `linear-gradient(160deg, #C9A6D6 0%, #E7A9B6 45%, #F2B48E 70%, #7E5A86 100%)` (dark theme: same hues at ~40% lightness).

**The No-Card Rule.** No box-shadows on columns, rows, inputs or buttons. A component that needs separation gets a hairline or more padding, never a shadow or a filled card.

### Shapes

**Square ledger, round signals.** Structure is rectilinear: sheet edges, columns, bars, and rows have no radius (sheet gets 2px when floating). Interactive controls get a barely-there 4px. Only status signals — the pill and its icon dot — are fully round, which makes them read instantly as "status, not structure".

- Hatch pattern (the signature texture): `background: repeating-linear-gradient(-45deg, var(--hatch-color) 0 1px, transparent 1px 6px), var(--hatch-ground);` — 1px diagonal hairline every 6px. Neutral: `hatch-line` on `hatch-bg`. Category: the category hue on `color-mix(in srgb, <hue> 12%, var(--canvas))`.
- Pie chart slices get a 2px border in `canvas` colour so slices read as separate pieces.
- Category swatch in rows: 8×8px square, `rounded.none`, filled with the category hatch.

### Components

#### App Header
Quiet utility strip. 52px tall, `surface` background, 1px `hairline` bottom border. Left cell: wordmark (Wordmark type, `ink`), with a 1px hairline on its right. Right cell: theme toggle as a 52×52 icon button with a 1px hairline on its left; 20px icon in `ink`. Hover: icon background `hatch-bg`. Focus-visible: 2px `ember` outline, offset −4px. `aria-label` flips between "Switch to dark mode"/"Switch to light mode".

#### Hero & Balance Block
- **Title:** Display type, `ink`, two lines ("Expense" / "& Budget").
- **Balance:** "Total Spending" in Meta (`ink`) → Figure L in `plum-ink` (`ember-ink` + `.over-limit` when over) → status pill → limit controls. Right-aligned block on ≥768px but text stays left-aligned inside it.
- **Status pill — neutral:** no limit → "No limit set"; under limit → "Rp 50.000 left of Rp 200.000".
- **Status pill — warning:** over limit → "Over budget by Rp 35.000", 16px ember circle with white up-arrow icon on the left. Replaces the neutral pill (only one pill visible at a time).

#### Buttons
- **Primary ("Add expense"):** Plum Ink fill, Canvas text, UI label type, 40px height, 0 24px padding, 4px radius, full width on mobile, auto width ≥768px. Hover: Plum Deep. Active: `translateY(1px)`. Focus-visible: 2px `ember` outline, 2px offset. Disabled: 40% opacity, no hover.
- **Ghost ("Set limit"):** transparent, Plum Ink text, 32px height, 0 12px padding, 1px `hairline` border. Hover: `hatch-bg` fill.
- **Icon / delete:** 28×28px hit area in rows (44px effective via padding on touch), `text-muted` icon; hover/focus → `ember-ink` icon on `ember-tint` circle. On hover-capable devices it rests at 55% opacity and reaches 100% on row hover/focus-within; on touch it is always 100%.

#### Inputs / Fields
- **Style:** `surface` fill, 1px `hairline` border, 4px radius, 40px height, Body type, `ink` text, `text-muted` placeholder.
- **Label:** UI label type above the field, 4px gap. Never placeholder-only.
- **Focus:** border becomes `plum-ink` + `box-shadow: 0 0 0 3px rgb(58 22 38 / .12)` (the one allowed shadow: a focus ring, not elevation).
- **Error:** border `ember-ink`; message in Meta, `ember-ink`, in `#formError` below the last field.
- **Amount field:** tabular numerals.
- **Compact (sort, limit):** 32px height, Meta type, 0 8px padding.

#### Column Label
Label caps, `text-muted`, uppercase, 16px below it before content. In the list column it shares a row with the sort select (`display:flex; justify-content:space-between; align-items:center`).

#### Transaction Row
```html
<li class="tx" data-category="Food">
  <span class="tx__swatch" aria-hidden="true"></span>
  <span class="tx__text">
    <span class="tx__name">Coffee</span>
    <span class="tx__meta">Food</span>
  </span>
  <span class="tx__amount">Rp 25.000</span>
  <button class="tx__delete icon-btn" data-id="…" aria-label="Delete Coffee, Rp 25.000">…x svg…</button>
</li>
```
Grid `8px 1fr auto auto`, column gap 12px, vertical padding 12px, no dividers (matches the reference's air-separated rows). Name: Body `ink`. Meta: Meta `text-muted`. Amount: Body strong `ink`, right-aligned. Swatch is vertically aligned to the name's first line. List scrolls inside its column: `max-height: 420px` (mobile: `320px`), `overflow-y: auto`, `scrollbar-gutter: stable`.

#### Step Bars (signature component — chart legend)
The reference's hatched day-columns, applied to the three categories. Rendered under the pie chart; it is the chart's legend (Chart.js legend is disabled).

```html
<li class="step-bar" data-category="Food" style="--share: 0.62">
  <span class="step-bar__figure"><span class="currency">Rp</span> 125.000</span>
  <span class="step-bar__bar" aria-hidden="true"></span>
  <span class="step-bar__label">Food</span>
</li>
```
- `display: grid; grid-template-columns: repeat(3, 1fr)`, 1px hairlines between items, **bars touch** (no gap) so their tops form a step silhouette.
- Bar zone height 96px; bar height = `calc(var(--share) * 96px)` where `--share = categoryTotal / maxCategoryTotal`, bottom-aligned, min 4px when the total > 0.
- Figure M (`plum-ink`) sits 8px above the bar's top, inset 12px from the left hairline. Label caps under the zone, 12px gap.
- Empty state (no transactions): three equal 24px neutral-hatch bars with "Rp 0".
- Height changes animate (see Motion).

#### Chart Frame
Pie chart max 220px wide, centred, inside the chart column. Chart.js options: `plugins.legend.display: false`, slice `borderColor: canvas`, `borderWidth: 2`, tooltip using `formatRupiah`. Empty state replaces the canvas with a 220px neutral-hatch circle placeholder + "No transactions yet" in Body `text-muted`.

#### Empty States
Body, `text-muted`, centred in their column, with a 48px-tall neutral hatch block above the text. No illustrations, no emoji.

#### Motion
- `--ease-out: cubic-bezier(0.22, 1, 0.36, 1)`.
- Step-bar height: 320ms `--ease-out`. Balance/figure text: 160ms opacity cross-fade on change. New row: 200ms fade + 4px rise. Theme switch: 200ms colour transition on `background-color, color, border-color`.
- `@media (prefers-reduced-motion: reduce)`: all durations → 0ms.

### Do's and Don'ts

#### Do:
- **Do** set every headline money figure in Source Serif 4, Plum Ink, with tabular lining numerals and the reduced `Rp` prefix.
- **Do** separate header cells and ledger columns with full-height 1px `hairline` borders and zero gap.
- **Do** use only spacing tokens (2, 4, 8, 12, 16, 24, 32, 48, 64px).
- **Do** keep the hero airy (24–32px insets) and column content tight (4–16px rhythm).
- **Do** use the diagonal hatch for bars, swatches and placeholders — it is the system's signature.
- **Do** keep a visible label above every input and an `aria-label` on every icon button.
- **Do** verify both themes at 320px, 768px, 1024px and 1280px.

#### Don't:
- **Don't** use box-shadows or filled cards to separate content (only the floating sheet ≥1140px and focus rings may cast shadows).
- **Don't** use coloured left-border stripes on rows; category is shown by the 8px hatched swatch.
- **Don't** show ember anywhere unless something needs attention.
- **Don't** set UI text in the serif or headline figures in the sans.
- **Don't** introduce font sizes between 15px and 27px, or anything below 11px.
- **Don't** round structural elements beyond 4px; only pills and icon dots are fully round.
- **Don't** put the dusk glow behind body-size text or let it reduce contrast below WCAG AA.
- **Don't** use emoji as UI icons (the old 🌙 toggle and ⚠ warning become inline SVG icons).

---

## CSS Implementation (`css/style.css`)

### Theming with CSS Custom Properties

Every token from [Design Tokens](#design-tokens) is declared on `:root` (light) and overridden by `[data-theme="dark"]` on `<body>`. JavaScript flips `document.body.dataset.theme` between `"light"` and `"dark"` — no class toggling needed.

```css
:root {
  /* colour */
  --canvas: #F4F4F6;  --surface: #FBFBFC;  --ink: #141216;
  --plum-ink: #3A1626; --plum-deep: #2A0F1B; --text-muted: #67616D;
  --hairline: #E2E0E5; --hatch-bg: #ECEBEE; --hatch-line: #D8C6CD;
  --ember: #E8622F; --ember-tint: #FDE4D8; --ember-ink: #A8401A;
  --glow-lilac: #E9D5F0; --glow-rose: #F6D3DC; --glow-peach: #FBDCC8;
  --cat-food: #B07A12; --cat-transport: #7457A6; --cat-fun: #C24D72;

  /* type */
  --font-serif: 'Source Serif 4', Georgia, serif;
  --font-sans: 'Instrument Sans', system-ui, sans-serif;

  /* space (4px grid) */
  --space-3xs: 2px; --space-2xs: 4px; --space-xs: 8px; --space-sm: 12px;
  --space-md: 16px; --space-lg: 24px; --space-xl: 32px; --space-2xl: 48px; --space-3xl: 64px;

  /* shape + motion */
  --radius-xs: 2px; --radius-sm: 4px; --radius-full: 999px;
  --ease-out: cubic-bezier(0.22, 1, 0.36, 1);
}

[data-theme="dark"] {
  --canvas: #17141A;  --surface: #1F1B23;  --ink: #F3EFF4;
  --plum-ink: #F2C9D6; --plum-deep: #FBE3EB; --text-muted: #A39CA8;
  --hairline: #322C37; --hatch-bg: #241F28; --hatch-line: #4A3A44;
  --ember: #F08A5D; --ember-tint: #3A1E14; --ember-ink: #F6A47F;
  --glow-lilac: #3B2A45; --glow-rose: #45262F; --glow-peach: #4A2C1F;
  --cat-food: #D9A23A; --cat-transport: #A58BD6; --cat-fun: #E57C9C;
}
```

In dark mode the primary button inverts naturally (light plum fill, dark canvas text).

### Category Colour Mapping

Each `<li>` row and step bar carries `data-category`. CSS attribute selectors set `--hatch-color` (and the swatch) from `--cat-food`, `--cat-transport`, `--cat-fun`. JavaScript reads the same values with `getComputedStyle(document.body).getPropertyValue('--cat-food')` so the chart and CSS never drift, and re-renders the chart after a theme toggle.

### Layout Implementation

- `.app`: full-bleed by default; `@media (min-width: 1140px)` → `max-width: 1080px; margin: var(--space-2xl) auto; border-radius: var(--radius-xs)` + sheet shadow; `body` gets the dusk page gradient.
- `.hero`: flex column, gap `--space-lg`; `@media (min-width: 768px)` → row, `justify-content: space-between`.
- `.ledger`: single column with `border-top: 1px solid var(--hairline)` on each column; `@media (min-width: 768px)` → `grid-template-columns: 1fr 1fr`, list spans 2; `@media (min-width: 1024px)` → `grid-template-columns: 1fr 1fr 1.3fr`, columns use `border-left: 1px solid var(--hairline)` (first column none).
- `.tx-list`: `max-height: 320px` (≥1024px: `420px`), `overflow-y: auto`.

---

## JavaScript Design (`js/script.js`)

### State

All mutable state lives in module-level variables. No global pollution — the script is wrapped in a `DOMContentLoaded` listener.

```js
let transactions = [];   // Array of { id, name, amount, category }
let spendingLimit = 0;   // Number; 0 means no limit set
let sortKey = 'none';    // 'none' | 'amount-asc' | 'amount-desc' | 'category'
// theme is read/written via document.body.dataset.theme directly
```

### Local Storage Keys

```js
const LS_TRANSACTIONS = 'ebv_transactions';
const LS_LIMIT        = 'ebv_limit';
const LS_THEME        = 'ebv_theme';
```

### Data Model

Each transaction object:

```js
{
  id:       String,   // crypto.randomUUID() or Date.now().toString()
  name:     String,   // trimmed, non-empty
  amount:   Number,   // positive integer (Rupiah, no decimals needed)
  category: String    // 'Food' | 'Transport' | 'Fun'
}
```

### Rupiah Formatter

```js
function formatRupiah(amount) {
  return 'Rp ' + amount.toLocaleString('id-ID');
}
```

`toLocaleString('id-ID')` produces dot-separated thousands natively (e.g., `15.000`), matching the required format.

### Core Functions

#### `loadState()`
Called once on startup. Reads `LS_TRANSACTIONS`, `LS_LIMIT`, and `LS_THEME` from `localStorage`, parses JSON where needed, and sets the in-memory variables. Applies the theme to `document.body.dataset.theme` immediately so there is no flash of wrong theme.

#### `saveTransactions()`
Serialises `transactions` to JSON and writes to `localStorage.setItem(LS_TRANSACTIONS, ...)`.

#### `addTransaction(name, amount, category)`
Pushes a new object onto `transactions`, calls `saveTransactions()`, then calls `render()`.

#### `deleteTransaction(id)`
Filters `transactions` by id, calls `saveTransactions()`, then calls `render()`.

#### `setSpendingLimit(value)`
Parses and validates the input, sets `spendingLimit`, writes to `localStorage`, then calls `render()`.

#### `toggleTheme()`
Flips `document.body.dataset.theme` between `'light'` and `'dark'`, writes the new value to `localStorage.setItem(LS_THEME, ...)`, swaps the toggle's inline SVG icon (moon ↔ sun) and its `aria-label`, then calls `render()` so the chart re-reads the theme colours.

#### `getSortedTransactions()`
Returns a shallow copy of `transactions` sorted according to `sortKey`. The original array is never mutated.

```
sortKey === 'none'         → insertion order (original array copy)
sortKey === 'amount-asc'   → sort by amount ascending
sortKey === 'amount-desc'  → sort by amount descending
sortKey === 'category'     → sort by category alphabetically
```

### `render()` — Central Rendering Function

`render()` is the only function that touches the DOM for data display. It runs three sub-tasks sequentially:

```
render()
  ├── renderTotal()
  ├── renderList()
  └── renderChart()
```

#### `renderTotal()`
1. Sums `transactions.map(t => t.amount)`.
2. Writes the figure to `#totalBalance` as `<span class="currency">Rp</span> ` + `amount.toLocaleString('id-ID')` (serif figure styling, see Typography → Rupiah figure styling).
3. If `spendingLimit > 0` and total exceeds limit: show `#limitWarning` with text "Over budget by Rp X", hide `#limitStatus`, add `.over-limit` class to `#totalBalance` (figure turns Ember Ink).
4. Otherwise: hide `#limitWarning`, remove `.over-limit`, show `#limitStatus` with "No limit set" (no limit) or "Rp X left of Rp Y" (under/at limit).

**Validates: Requirements 3.1, 3.2, 7.2, 7.3**

#### `renderList()`
1. Gets `getSortedTransactions()`.
2. If empty: show `#listEmpty`, clear `#transactionList`, return.
3. Otherwise: hide `#listEmpty`, build `<li>` elements using the Transaction Row markup from [Components](#components):
   ```html
   <li class="tx" data-category="Food">
     <span class="tx__swatch" aria-hidden="true"></span>
     <span class="tx__text">
       <span class="tx__name">Coffee</span>
       <span class="tx__meta">Food</span>
     </span>
     <span class="tx__amount">Rp 25.000</span>
     <button class="tx__delete icon-btn" data-id="..." aria-label="Delete Coffee, Rp 25.000">…svg…</button>
   </li>
   ```
   The item name is user input: escape it (or build nodes with `textContent`) before inserting.
4. Replaces `#transactionList` contents.

**Validates: Requirements 2.1, 2.2, 2.4, 6.1, 6.2, 6.3**

#### `renderChart()`
Manages a single Chart.js instance stored in a module-level variable `chartInstance`.

1. Aggregate amounts per category:
   ```js
   const totals = { Food: 0, Transport: 0, Fun: 0 };
   transactions.forEach(t => totals[t.category] += t.amount);
   ```
2. Render the Step Bars into `#categoryBars` (always, including the empty state): one `<li class="step-bar" data-category="…">` per category with `--share = total / maxTotal` (0 when `maxTotal` is 0) and the serif figure markup.
3. If all totals are 0 (no transactions): destroy any existing chart, show `#chartEmpty` (neutral hatch placeholder), hide `<canvas>`, return.
4. Otherwise: hide `#chartEmpty`, show `<canvas>`.
5. If `chartInstance` exists, call `chartInstance.destroy()` before creating a new one (avoids Chart.js canvas reuse warning).
6. Create new `Chart(ctx, { type: 'pie', data: { ... }, options: { responsive: true, plugins: { legend: { display: false } } } })`.
   - Labels: `['Food', 'Transport', 'Fun']`
   - Data: `[totals.Food, totals.Transport, totals.Fun]`
   - Background colours: read from CSS so chart, swatches and bars always match the active theme:
     `const css = getComputedStyle(document.body); ['--cat-food','--cat-transport','--cat-fun'].map(v => css.getPropertyValue(v).trim())`
   - `borderColor`: value of `--canvas`; `borderWidth: 2`.
   - Tooltip label callback uses `formatRupiah`.
7. `toggleTheme()` calls `render()` after flipping the theme so the chart picks up the new colours.

**Validates: Requirements 4.1, 4.2, 4.3, 4.4**

### Event Wiring

All listeners are attached once inside the `DOMContentLoaded` callback:

| Event | Element | Handler |
|---|---|---|
| `submit` | `#transactionForm` | Validate fields → `addTransaction()` or show `#formError` |
| `click` (delegated) | `#transactionList` | Match `[data-id]` on `.btn-delete` → `deleteTransaction(id)` |
| `change` | `#sortSelect` | Set `sortKey` → `render()` |
| `click` | `#limitBtn` | Read `#limitInput` → `setSpendingLimit()` |
| `click` | `#themeToggle` | `toggleTheme()` |

#### Form Validation Logic

```
if itemName.value.trim() === ''   → error "Item name is required."
if amount.value === ''            → error "Amount is required."
if parseFloat(amount.value) <= 0 → error "Amount must be a positive number."
if category.value === ''          → error "Please select a category."
otherwise → clear error, addTransaction(...)
```

**Validates: Requirements 1.1, 1.2, 1.3, 1.4, 1.5**

### Startup Sequence

```js
document.addEventListener('DOMContentLoaded', () => {
  loadState();   // read localStorage, apply theme
  render();      // paint initial UI from loaded state
  wireEvents();  // attach all DOM listeners
});
```

**Validates: Requirements 5.2, 5.3, 7.4, 8.3**

---

## Data Flow Diagram

```mermaid
sequenceDiagram
    participant User
    participant DOM
    participant Script as js/script.js
    participant LS as localStorage

    Note over Script,LS: Page load
    Script->>LS: getItem(ebv_transactions, ebv_limit, ebv_theme)
    LS-->>Script: stored data
    Script->>DOM: apply theme, render()

    Note over User,LS: Add transaction
    User->>DOM: fill form + submit
    DOM->>Script: submit event
    Script->>Script: validate fields
    Script->>Script: addTransaction()
    Script->>LS: setItem(ebv_transactions)
    Script->>DOM: render()

    Note over User,LS: Delete transaction
    User->>DOM: click Delete
    DOM->>Script: click event (delegated)
    Script->>Script: deleteTransaction(id)
    Script->>LS: setItem(ebv_transactions)
    Script->>DOM: render()
```

---

## Components and Interfaces

The app has no network interfaces or modules in the traditional sense — it is a single JS file. "Components" here are the logical units within `js/script.js` and the DOM sections they own.

| Component | DOM Owner | Responsibility |
|---|---|---|
| **State Store** | — | In-memory `transactions`, `spendingLimit`, `sortKey`; wraps all localStorage reads/writes |
| **Input Form** | `#transactionForm`, `#formError` | Collects user input, validates, delegates to State Store |
| **Balance Display** | `#balanceSection`, `#totalBalance`, `#limitWarning` | Shows formatted total; applies/removes over-limit styling |
| **Transaction List** | `#transactionList`, `#listEmpty`, `#sortControls` | Renders sorted rows; delete button delegation |
| **Chart** | `#expenseChart` canvas, `#chartEmpty`, `#categoryBars` | Owns the Chart.js instance; aggregates per-category totals; renders the Step Bars legend |
| **Spending Limit Control** | `#limitInput`, `#limitBtn` | Reads and saves the limit; triggers re-render |
| **Theme Toggle** | `#themeToggle` | Flips `data-theme` attribute; persists choice |
| **render()** | Entire `<main>` | Orchestrates Balance Display + Transaction List + Chart in one call |

### Internal Interface Contract

Every mutation function follows the same pattern:

```
mutate state → save to localStorage → call render()
```

No component reads DOM state to make decisions — it always reads from the in-memory state variables.

---

## Data Models

### Transaction Object

```js
{
  id:       String,   // unique identifier — crypto.randomUUID() with Date.now() fallback
  name:     String,   // trimmed item name, non-empty
  amount:   Number,   // positive integer (whole Rupiah, no decimals)
  category: String    // one of: 'Food' | 'Transport' | 'Fun'
}
```

### Local Storage Schema

| Key | Value Type | Example |
|---|---|---|
| `ebv_transactions` | JSON string → `Transaction[]` | `[{"id":"abc","name":"Coffee","amount":25000,"category":"Food"}]` |
| `ebv_limit` | JSON string → `Number` | `"150000"` |
| `ebv_theme` | Plain string | `"dark"` or `"light"` |

### Derived State (computed on every render, never stored)

| Derived Value | Computation |
|---|---|
| Total Balance | `transactions.reduce((sum, t) => sum + t.amount, 0)` |
| Category Totals | `{ Food: N, Transport: N, Fun: N }` summed from transactions |
| Sorted List | Shallow copy of `transactions` sorted by `sortKey` |
| Over-limit flag | `spendingLimit > 0 && total > spendingLimit` |

---

## Error Handling

| Scenario | Handling |
|---|---|
| Empty/invalid form submit | Show inline `#formError` message; do not add transaction |
| `localStorage` unavailable | `try/catch` around all `localStorage` calls; app works with in-memory state only |
| Chart.js CDN fails to load | `renderChart()` guards with `if (typeof Chart === 'undefined') return` |
| Non-numeric spending limit | `isNaN(parsed)` check; show inline error, do not save |
| `JSON.parse` failure on stored data | `try/catch`; fall back to empty array |

---

## Responsive & Accessibility Notes

- Viewport meta tag: `<meta name="viewport" content="width=device-width, initial-scale=1">`.
- All interactive controls have associated `<label>` elements or `aria-label` attributes.
- Colour contrast in both themes meets WCAG AA for text on background (token values in [Design Tokens](#design-tokens) were chosen for ≥4.5:1 text and ≥3:1 data marks).
- No horizontal scroll on 320 px screens; breakpoints at 768px, 1024px and 1140px (see [Layout](#layout)).
- Visible focus on every control (2px Ember outline on buttons, Plum ring on fields).
- Icon-only buttons (theme toggle, delete) carry descriptive `aria-label`s; no emoji icons.
- `prefers-reduced-motion: reduce` disables all transitions.

## Correctness Properties

### Property 1: Balance Invariant

For any sequence of add and delete operations, the displayed Total Balance equals the exact sum of all stored transaction amounts. Adding a transaction with amount X increases the total by exactly X; deleting it decreases the total by exactly X.

**Validates: Requirements 3.1, 3.2**

### Property 2: Persistence Round-Trip

Any transaction added before a page reload is present and unchanged (same id, name, amount, category) after reload. Deleted transactions do not reappear.

**Validates: Requirements 5.1, 5.2**

### Property 3: Sort Non-Mutation

The order of `transactions` in memory and in localStorage is never altered by a sort operation. Only the rendered list order changes; the stored array remains in insertion order.

**Validates: Requirements 6.2, 6.3**

### Property 4: Over-Limit Consistency

The warning state is always consistent with the current total and limit after any add, delete, or limit change. The warning is shown if and only if `spendingLimit > 0` and `total > spendingLimit`.

**Validates: Requirements 7.2, 7.3, 7.5**

### Property 5: Chart–List Consistency

The category totals rendered in the pie chart always equal the sum of amounts across all transactions for each category, matching the transaction list at the time of the last render.

**Validates: Requirements 4.2, 4.4**

---

## Testing Strategy

Per project constraints, no test files or test setup are required. Manual browser testing covers:

- Happy path: add transactions across all categories, verify list, total, and chart update.
- Validation: submit with blank fields, negative amount, zero amount.
- Persistence: add items, reload page, confirm data restored.
- Delete: remove a transaction, confirm total and chart recalculate.
- Sort: cycle through all sort options, confirm order changes without altering stored data.
- Spending limit: set limit below current total, confirm warning appears; raise limit, confirm warning clears.
- Theme toggle: switch themes, reload, confirm preference persists.
- Empty state: delete all transactions, confirm empty-state messages and chart placeholder appear.
