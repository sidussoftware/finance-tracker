# Frontend Restyle Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the existing screens the layout and look of the reference app, light and dark, with no new functions.

**Architecture:** Tailwind 4 through its Vite plugin. All colours are CSS variables in `src/index.css`, redefined
under `prefers-color-scheme: dark`; Tailwind utilities and the Recharts props read the same variables, so no theme
code runs in JavaScript. Shared parts live in `src/components/ui.tsx`; pages keep their data logic and change markup.

**Tech Stack:** React 19, Vite 8, Tailwind 4.3 (`tailwindcss`, `@tailwindcss/vite`), `lucide-react` 1.x, Recharts 3,
Vitest + Testing Library + vitest-axe.

**Spec:** `docs/superpowers/specs/2026-12-22-frontend-restyle-design.md`

**Reference (style source only):** `/home/user/luucka21/finance-tracker/frontend/src` — if missing,
`git clone --depth 1 https://github.com/LuuckA21/finance-tracker /home/user/luucka21/finance-tracker`. Take class
strings from the file each task names. Ignore its i18n, search, hooks and backend.

## Global Constraints

- UI copy Italian only; code, commits and docs in English. Existing copy does not change unless a task says so.
- Only three new dependencies: `tailwindcss`, `@tailwindcss/vite` (dev), `lucide-react`.
- Text contrast ≥ 4.5:1, control borders ≥ 3:1, in both themes. Focus always visible. Icons are `aria-hidden`.
- No page wider than the viewport at 320 px and 390 px.
- No backend change, no API change, no change to queries, mutations, parsing or validation.
- Colours only through tokens: no hex value outside `src/index.css`.
- Work in `frontend/`. Every task ends with `npm run lint && npm run typecheck && npm test && npm run build` green.
- Conventional Commits on branch `claude/restyle-tailwind-3241`; no PR, merge, version bump or release unless asked.
- Load the `dataviz` skill before touching chart code (Task 4).

## Review Focus

1. Reopening "Nuova posizione" after a refused save: the form is empty and shows no old error (Task 3).
2. A past month, `/patrimonio/2026-11`: "Inserisci mese" is the active menu item, and Patrimonio is not (Task 2).
3. Following a link in the phone menu closes the menu; so does moving the focus out of it (Task 2).
4. Dark theme: tooltips, axes and legend stay readable; Recharts defaults to a white tooltip (Tasks 1, 4, 6).
5. A 100-character position name and 9-digit amounts at 320 px: the page does not scroll sideways (Tasks 3, 6).

---

### Task 1: Tokens and shared components

**Files:**
- Modify: `package.json`, `package-lock.json`, `vite.config.ts`, `src/index.css` (rewritten), `src/test/setup.ts`
- Modify: `src/components/TableScroll.tsx` (class only)
- Create: `src/components/ui.tsx`
- Test: `src/theme.test.ts`, `src/components/ui.test.tsx`

**Interfaces:**
- Produces, from `src/components/ui.tsx`:
  - `Button(props: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant })`, where
    `type Variant = "primary" | "secondary" | "danger"`; defaults `secondary` and `type="button"`.
  - `ButtonLink({ to: string; variant?: Variant; children: ReactNode })`: a router `Link` with the same look.
  - `Card({ title?: ReactNode; children: ReactNode })`: with `title`, a `<section>` named by its `<h2>`; without, a `<div>`.
  - `PageHeader({ title: string; actions?: ReactNode })`: the page's `<h1>`, actions at the right.
  - `ErrorAlert({ children: ReactNode })`: a `<p role="alert">`.
  - `Loading()`: "Caricamento…" with a spinning icon.
  - `EmptyState({ children: ReactNode })`: dashed box.
  - `Badge({ children: ReactNode })`: neutral pill.
  - `Modal({ title: string; open: boolean; onClose: () => void; children: ReactNode })`: native `<dialog>` named by its
    title, close button "Chiudi", children mounted only while open.
- Produces, from `src/index.css`: utilities `bg-page`, `bg-surface`, `bg-surface-2`, `border-line`, `text-ink`,
  `text-ink-2`, `text-muted`, `text-accent`, `bg-accent-fill`, `bg-accent-fill-hover`, `bg-accent-soft`, `text-good`,
  `text-bad`, `bg-bad-soft`, `text-warn-ink`, `bg-warn-soft`; classes `.card`, `.input`, `.data-table`; variables
  `--grid`, `--axis`, `--series-1` … `--series-8`, `--series-other`.

- [ ] **Step 1: Write the failing token test** `src/theme.test.ts`

Start the file with `/// <reference types="node" />` and read `src/index.css` with `readFileSync`: the test config
empties CSS imports, `?raw` included. Parse the first `:root {…}` block as light and the `:root` block inside
`@media (prefers-color-scheme: dark)` as dark. For each theme:

```ts
const TEXT = ["ink", "ink-2", "muted", "accent", "good", "bad"];
const BACKGROUNDS = ["page", "surface", "surface-2"];
// every TEXT on every BACKGROUND ≥ 4.5, and these pairs ≥ 4.5:
const PAIRS = [["ink", "accent-soft"], ["accent", "accent-soft"], ["bad", "bad-soft"], ["warn-ink", "warn-soft"]];
// "#ffffff" on accent-fill and on accent-fill-hover ≥ 4.5; control on surface ≥ 3
// both themes define the same variable names
```

- [ ] **Step 2: Write the failing component test** `src/components/ui.test.tsx`

- `Modal` closed: `queryByText("Contenuto")` is null. Open: `getByRole("dialog", { name: "Titolo" })` contains it.
- Clicking "Chiudi" calls `onClose` once. A `cancel` event on the dialog (what Escape fires) calls `onClose` once.
- `Card` with a title: `getByRole("region", { name: "Titolo" })`.
- `Button` has `type="button"` by default, and keeps `type="submit"` when given.
- axe finds no violations in a page with every component rendered.

- [ ] **Step 3: Run both** — `npx vitest run src/theme.test.ts src/components/ui.test.tsx`
Expected: FAIL (tokens missing; `./ui` cannot be resolved).

- [ ] **Step 4: Install and wire Tailwind**

`npm i -D tailwindcss @tailwindcss/vite && npm i lucide-react`; add `tailwindcss()` to `plugins` in `vite.config.ts`.
Run: `grep -c 'oxide-linux-x64-musl"' package-lock.json`
Expected: at least `1`; the Docker build runs `npm ci` on Alpine.

- [ ] **Step 5: Rewrite `src/index.css`**

Remove all the old rules: unlayered CSS beats Tailwind's utilities. Pages not yet converted look bare until their task.
Structure as in the reference's `index.css`, without `data-theme` and print rules. Values:

| Variable | Light | Dark |
|---|---|---|
| `page` | `#f5f5f3` | `#0d0d0d` |
| `surface` | `#fcfcfb` | `#1a1a19` |
| `surface-2` | `#f0efec` | `#242423` |
| `line` | `rgba(11, 11, 11, 0.1)` | `rgba(255, 255, 255, 0.1)` |
| `control` (input border) | `#898781` | `#898781` |
| `ink` | `#0b0b0b` | `#ffffff` |
| `ink-2` | `#52514e` | `#c3c2b7` |
| `muted` | `#6b6963` | `#989690` |
| `accent` (text) | `#256abf` | `#5598e7` |
| `accent-fill` (under white text) | `#256abf` | `#256abf` |
| `accent-fill-hover` | `#1f62b3` | `#2b71c9` |
| `accent-soft` | `#e6f0fc` | `#16263a` |
| `good` | `#006300` | `#0ca30c` |
| `bad` | `#b42323` | `#ef7070` |
| `bad-soft` | `#fdecec` | `#3a1818` |
| `warn-soft` | `#fff6e0` | `#33290f` |
| `warn-ink` | `#7a5200` | `#f3c860` |
| `grid` | `#e1e0d9` | `#2c2c2a` |
| `axis` | `#c3c2b7` | `#383835` |
| `series-1` … `series-8` | `#2a78d6 #eb6834 #1baf7a #eda100 #e87ba4 #008300 #4a3aa7 #e34948` | `#3987e5 #d95926 #199e70 #c98500 #d55181 #008300 #9085e9 #e66767` |
| `series-other` | `#a3a29c` | `#6f6e69` |

- `@layer base`: page background, ink and system font; `:focus-visible` outline 3px `--accent`, offset 2px; the
  existing `prefers-reduced-motion` rule.
- `@layer components`: `.card` and `.input` from the reference, with `.input` bordered by `--control` and no own focus
  style (the global outline applies). `.data-table`: full width, `text-sm`; header cells `text-xs` muted, medium weight;
  cells `0.5rem` padded with a `--line` bottom border, none on the last body row; `.number` right-aligned with tabular
  figures; `caption` left, semibold; `tfoot` semibold.

- [ ] **Step 6: Write `src/components/ui.tsx`** from the reference's `components/ui.tsx`

Differences from the reference: `bg-accent-fill` / `hover:bg-accent-fill-hover` for `primary`; Italian strings inline.
jsdom has no `showModal`/`close`: define both on `HTMLDialogElement.prototype` in `src/test/setup.ts`
(`showModal` sets `open`; `close` clears it and dispatches `close`). In `TableScroll`, replace the class
`table-scroll` with `overflow-x-auto`.

- [ ] **Step 7: Run the full checks** (Global Constraints). Expected: all green, the 52 existing tests included.

- [ ] **Step 8: Commit** — `feat(frontend): Tailwind, colour tokens and shared components`

---

### Task 2: Navigation, login and small pages

**Files:**
- Modify: `src/components/Layout.tsx`, `src/components/ComingSoon.tsx`, `src/features/auth/LoginPage.tsx`,
  `src/features/currencies/RatesAsOf.tsx`
- Test: `src/components/Layout.test.tsx`

**Interfaces:**
- Consumes: `Button`, `ErrorAlert`, `PageHeader`, tokens (Task 1); `currentMonth()` from `src/format.ts`.

- [ ] **Step 1: Write the failing tests** in `Layout.test.tsx`

Let `renderLayout(path = "/patrimonio")` also serve `/patrimonio/:month` and `/patrimonio/posizioni`.

- "renders nav links with hrefs": add Inserisci mese → `/patrimonio/${currentMonth()}` and Posizioni →
  `/patrimonio/posizioni`.
- "marks only the current page": at `/patrimonio/2026-11` the only link with `aria-current="page"` is Inserisci mese;
  at `/patrimonio/posizioni` only Posizioni; at `/patrimonio` only Patrimonio.
- "opens and closes the phone menu": the button "Apri menu" has `aria-expanded="false"`; after a click there are two
  navigations and the button is "Chiudi menu" with `aria-expanded="true"`; clicking Posizioni in the second navigation
  leaves one.
- "closes the phone menu when the focus leaves it": open it, focus a button inside `<main>`, one navigation remains.
- "has no axe violations" also with the phone menu open, disabling axe's `landmark-unique` there (CSS hides one of the
  two navigations; jsdom does not apply it).

- [ ] **Step 2: Run** `npx vitest run src/components/Layout.test.tsx`. Expected: the new tests FAIL.

- [ ] **Step 3: Rewrite `Layout`** from the reference's `components/Layout.tsx`

- Brand: `PiggyBank` tile + "Finance Tracker". No search, user name or version. `logout` stays as it is.
- Icons: Patrimonio `PiggyBank`, Inserisci mese `CalendarPlus`, Posizioni `Wallet`, Movimenti `ArrowLeftRight`,
  Report `BarChart3`, Impostazioni `Settings`, Esci `LogOut`. Separators after Posizioni and after Report.
- Active item: `matchPath(to, pathname)`, except Inserisci mese, which matches `/^\/patrimonio\/\d/`. Set
  `aria-current="page"` and, with it, the reference's active classes. Patrimonio must not match sub-pages.
- Phone: sticky `<header>` holding the bar and, while open, the menu **in the flow** (`max-h` of the screen below the
  bar, `overflow-y-auto`), not the reference's fixed overlay, which would leave focusable content hidden behind it.
  It closes on a link click and when the header's `onBlur` has a `relatedTarget` outside the header; a null
  `relatedTarget` is ignored (Safari does not focus clicked links).

- [ ] **Step 4: Restyle the small pages**

- `LoginPage`: the reference's card with `LockKeyhole`; `<h1>` stays "Accedi", with "Finance Tracker" as the line under
  it; `.input` fields, primary button. The error keeps `id="login-error"`.
- `ComingSoon`: `PageHeader` + "In arrivo." in `text-ink-2`.
- `RatesAsOf`: `text-xs text-muted`; when stale, a `bg-warn-soft text-warn-ink` box. Texts unchanged.

- [ ] **Step 5: Run the full checks.** Expected: green; `LoginPage` and `RatesAsOf` tests pass unmodified.

- [ ] **Step 6: Commit** — `feat(frontend): sidebar navigation and restyled login`

---

### Task 3: Positions page

**Files:**
- Modify: `src/features/net-worth/PositionsPage.tsx`, `src/features/net-worth/types.ts`,
  `src/features/net-worth/NetWorthCharts.tsx` (import only)
- Test: `src/features/net-worth/PositionsPage.test.tsx`

**Interfaces:**
- Produces: `TYPE_COLORS: Record<PositionType, string>` from `./types`.
- Consumes: `Badge`, `Button`, `Card`, `EmptyState`, `ErrorAlert`, `Loading`, `Modal`, `PageHeader` (Task 1);
  `POSITION_TYPES`, `TYPE_LABELS` from `./types`.

- [ ] **Step 1: Change and add the tests**

- "groups positions by type": region "ETF" holds a list item with VWCE, "EUR", the badge "Archiviata" and the button
  "Ripristina VWCE"; region "Conto" holds UBS with "Archivia UBS" and no "Archiviata"; there is no region "Azioni".
  It replaces "lists positions with type labels and status".
- `createApple()` first clicks the button "Nuova posizione"; the form is inside the dialog of that name.
- "creates a position…" also expects the dialog to be gone after the save.
- "opens an empty form after a refused save": 409 → alert visible → "Chiudi" → "Nuova posizione" again → Nome is empty
  and there is no alert.
- "locks type and currency…": the form "Modifica UBS" is inside the dialog "Modifica UBS".
- axe: once with the page, once with the dialog open.

- [ ] **Step 2: Run** `npx vitest run src/features/net-worth/PositionsPage.test.tsx`. Expected: FAIL.

- [ ] **Step 3: Change `PositionsPage`**, look from the reference's `pages/PositionsPage.tsx`

- `PageHeader` "Posizioni" with the primary button "Nuova posizione" (`Plus` icon). One `Card` per type in
  `POSITION_TYPES` order, only for types with positions, its title preceded by a dot in the type's colour
  (`TYPE_COLORS`, moved from `NetWorthCharts.tsx` to `types.ts` as `var(--series-1)` … `var(--series-8)` in the
  existing type order, `ALTRO` = `var(--series-other)`).
- Rows: `<li>` with the name (wraps anywhere, so long names fit), currency in `text-xs text-muted`, badge when
  archived, and the three buttons with their current accessible names, wrapping under the name when narrow.
- Create and edit both open in `Modal`, so the focus returns to the button that opened it. Each form's mutation lives in
  the component mounted inside the modal: closing it drops input and error. The `key` counter in `NewPosition` goes.
- Archive/delete, `window.confirm`, field errors and the lock hint keep their behaviour and text.

- [ ] **Step 4: Run the full checks.** Expected: green.

- [ ] **Step 5: Commit** — `feat(frontend): positions grouped by type, edited in a dialog`

---

### Task 4: Net worth page and charts

**Files:**
- Modify: `src/features/net-worth/NetWorthPage.tsx`, `src/features/net-worth/NetWorthCharts.tsx`
- Test: `src/features/net-worth/NetWorthPage.test.tsx`

**Interfaces:**
- Consumes: `ButtonLink`, `Card`, `EmptyState`, `ErrorAlert`, `Loading`, `PageHeader` (Task 1); `TYPE_COLORS` (Task 3).

- [ ] **Step 1: Write the failing test** "draws the charts with theme colours"

```tsx
const { container } = renderPage(); // with server(summary), after the positions table appears
const charts = [...container.querySelectorAll(".recharts-surface")].map((c) => c.outerHTML).join("");
expect(charts).toContain("var(--series-1)");
expect(charts).not.toMatch(/(fill|stroke)="#/);
```

- [ ] **Step 2: Run it.** Expected: FAIL (hex colours in the charts).

- [ ] **Step 3: Restyle the page**

- `PageHeader` "Patrimonio" with `ButtonLink` "Inserisci mese" (primary) and "Posizioni" (secondary); `RatesAsOf` below.
- First `Card`: the region "Totale" (label, value `text-4xl sm:text-5xl`, delta, hint) and, **beside it, not inside**,
  `TotalChart`; its table repeats the total and the region must hold it once. Delta `text-good` when positive,
  `text-bad` when negative, `text-ink-2` when zero; its sign stays, so colour is never the only cue.
- "Dettaglio del mese" `<h2>` with the month select at its right, then a `Card` with the composition and a `Card` with
  the positions table. Then a `Card` with `ByTypeChart`. Captions and names stay as they are.
- "Nessun mese inserito." in `EmptyState`.

- [ ] **Step 4: Restyle the charts**

- `INK`, `INK_2`, `GRID`, `AXIS` become `var(--ink)`, `var(--muted)`, `var(--grid)`, `var(--axis)`; white dot strokes
  become `var(--surface)`; the bar cursor `var(--grid)` at opacity 0.5.
- `TotalChart`: `AreaChart` with one 2px `Area`, `fillOpacity` 0.1, dots kept (a single month must be visible).
- One shared `tooltipProps` for the three tooltips: `contentStyle` background `var(--surface)`, border
  `1px solid var(--line)`, radius `0.5rem`; `labelStyle` and `itemStyle` colour `var(--ink)`.
- Tables take `data-table`; `visually-hidden` becomes `sr-only`; chart and table side by side from `lg`.

- [ ] **Step 5: Run the full checks.** Expected: green; the existing tests of this page pass unmodified.

- [ ] **Step 6: Commit** — `feat(frontend): net worth page in cards, charts follow the theme`

---

### Task 5: Month entry page

**Files:**
- Modify: `src/features/net-worth/MonthEntryPage.tsx`

**Interfaces:**
- Consumes: `Button`, `ButtonLink`, `Card`, `EmptyState`, `ErrorAlert`, `Loading`, `PageHeader` (Task 1).

Markup only; the page's existing tests are the check and must pass unmodified.

- [ ] **Step 1: Restyle**, look from the reference's `pages/BulkUpdatePage.tsx`

- `PageHeader` with the current title; actions: "Mese precedente", the month input, "Mese successivo".
- The form in a `Card`: pre-fill note as a `bg-accent-soft` line; `data-table` inside `overflow-x-auto`; inputs
  `.input` with `w-36`, right-aligned, tabular; field errors `text-xs text-bad` under their input; "(archiviata)" muted.
- Under the table: delta hint, `RatesAsOf`, `ErrorAlert`, then the primary "Salva" and the `<output>`.
- "Nessuna posizione attiva." with its link in `EmptyState`.

- [ ] **Step 2: Run the full checks.** Expected: green, `MonthEntryPage.test.tsx` unmodified
(`git diff --stat` does not list it).

- [ ] **Step 3: Commit** — `feat(frontend): restyled month entry`

---

### Task 6: Check in a real browser, changelog

**Files:**
- Modify: `CHANGELOG.md`

- [ ] **Step 1: Look for leftovers**

Run: `grep -rnE '#[0-9a-fA-F]{3,6}\b' src --include=*.tsx --include=*.ts | grep -v test; grep -rnE 'className="(error|hint|warning|field|actions|links|hero[a-z-]*|table-scroll|visually-hidden)"' src`
Expected: no output.

- [ ] **Step 2: Measure in Chromium** with a script in the scratchpad, not committed

Start the dev backend and Vite as the README says; stop only what you started. For login, Patrimonio, month entry,
Posizioni, Posizioni with the dialog open, Movimenti, at 320, 390, 1024 and 1280 px, light and dark
(`colorScheme`), run the pages in parallel contexts and check:

- `documentElement.scrollWidth <= clientWidth`, also with a position named with 100 characters and no spaces, valued
  `123456789.12` (create it for the check, then delete its value and the position);
- keyboard on "Nuova posizione": Enter opens it with the focus inside, Escape closes it, the focus is back on the button;
- the phone menu opens, navigates and closes; at 1024 px the sidebar shows and the menu button does not.

Expected: every check passes. Fix what does not, with a unit test where jsdom can see it.

- [ ] **Step 3: Look at the screenshots**, light and dark, desktop and phone, hovering a chart for its tooltip.
Expected: no unreadable text, cut content or white boxes in dark. Send them to the user.

- [ ] **Step 4: Add to `CHANGELOG.md`**, under `[Unreleased]` → `Added`:
"Look: sidebar navigation (menu on phones), cards, and a dark theme that follows the device."

- [ ] **Step 5: Run the full checks, commit** — `docs: changelog for the new look` — and push the branch.
