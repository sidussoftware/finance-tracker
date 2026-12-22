# Finance Tracker — Step 5: Income and Expenses (Entrate e uscite) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The owner records income and expenses in any ECB currency, with a category and tags, finds them again
with filters, and sees reports in CHF by month, category and tag.

**Architecture:** A `transactions` feature package in the backend. Categories, tags and transactions are JPA
entities; `amountChf` and the reports are read with SQL through the existing `to_chf` function, so nothing
converted is ever stored. The frontend gets `src/features/transactions/` with three screens (Movimenti, Report,
Impostazioni), which replace today's placeholders on the same routes.

**Tech Stack:** as plans 1–5. No new dependency.

**Spec:** `docs/superpowers/specs/2026-12-19-finance-tracker-design.md`, sections *Entrate e uscite*, *Cambi BCE*
(conversion, 14-day guard, `ratesAsOf`), *Frontend*, *Test*. Look: `2026-12-22-frontend-restyle-design.md`.

## Global Constraints

- Backend package `io.github.sidussoftware.financetracker.transactions` (`dto/` inside it); package-private where possible (04).
- API under `/api/v1`; DTO records only; amounts are `BigDecimal` serialized as JSON strings; enums `UPPER_SNAKE`; errors as
  Problem Details, field errors as `errors: [{field, message}]` (07). Every endpoint requires login.
- Each transaction converts at its own `booking_date` with `to_chf(amount, currency, booking_date)`; sums stay unrounded
  `numeric`; only returned CHF amounts are rounded, in SQL, with `round(…, 2)` (half-up).
- A transaction has **no type column**: its type is its category's type.
- Net worth and transactions are independent: no transaction changes a position.
- New migrations only, never an edit of an applied one; they only add tables, so the previous release keeps working.
- User-facing text in Italian, backend messages included; code, commits, docs in English.
- Numbers and dates in `it-CH` through `src/format.ts`; WCAG 2.2 AA; every chart has a table with the same data; colour is
  never the only difference (income and expense also differ by sign and text).
- Colours only from the CSS variables in `src/index.css`; shared parts from `src/components/ui.tsx`.

## Decisions this plan adds to the spec

| Decision | Why |
|---|---|
| Booking date from 1999-01-01 to today; a future date is refused | Same limits as the months; a mistyped year would otherwise distort a report unnoticed |
| The transaction request carries tag **names**; the server finds or creates them in the same DB transaction | A refused save leaves no orphan tag behind |
| Categories and tags are both managed on `/impostazioni`, in two cards, not on two pages | Two short lists; one page less |
| The reports also return the total (year; category and period) | The browser must not add up decimal strings; tags get none, because one transaction can count in several |
| Filters and page (`page`, from 0 as in the API) live in the URL of `/movimenti` | Back button and reload keep them |
| The transaction form opens in the existing `Modal` | As for positions |

## Review Focus

1. A tag typed but not confirmed when the owner presses "Salva" → it is saved with the transaction, not lost.
   *(Task 5 `savesTheTagStillInTheField`)*
2. Two tags that differ only in case ("Grecia", "grecia"), in one request or against an existing tag → one tag, no `500`.
   *(Task 2 `tagsAreFoundOrCreatedIgnoringCase`)*
3. Deleting the last transaction of the last page → the list shows the new last page, not "Nessun movimento".
   *(Task 5 `goesBackWhenThePageNoLongerExists`)*
4. An old transaction in a currency the ECB no longer publishes → its note can still be edited; the currency stays selectable.
   *(Task 2 `keepsACurrencyNoLongerPublished`, Task 5 `editKeepsACurrencyNotInTheList`)*
5. Many small foreign amounts → the report rounds the sum, not each row. *(Task 3 `roundsTheSumNotTheRows`)*

---

### Task 1: Categories and tags API

**Files:**
- Create: `backend/src/main/resources/db/migration/V2026_12_22_1800__create_transactions.sql`
- Create: `.../transactions/TransactionType.java`, `Category.java`, `CategoryRepository.java`, `CategoryService.java`,
  `CategoryController.java`, `Tag.java`, `TagRepository.java`, `TagService.java`, `TagController.java`,
  `dto/CategoryRequest.java`, `dto/CategoryResponse.java`, `dto/TagRequest.java`, `dto/TagResponse.java`
- Test: `.../transactions/CategoryControllerIT.java`, `TagControllerIT.java`

**Interfaces:**
- Consumes: `ConflictException(String)`, `NotFoundException()` (`config/`); `TestLogin.login(mvc)`, `TestLogin.realCsrf(mvc)`.
- Produces:
  - Schema, all four tables in one migration. `id`, `created_at`, `updated_at` and constraint style as `create_positions.sql`:
    - `categories(name text, type text)`: `ck_categories_name` (1–50 characters), `ck_categories_type` (`INCOME`, `EXPENSE`),
      unique index `uq_categories_type_name` on `(type, lower(name))`;
    - `tags(name text)`: `ck_tags_name` (1–50), unique index `uq_tags_name` on `lower(name)`;
    - `transactions(booking_date date, amount numeric(19,4), currency char(3), category_id uuid, note text null, version bigint default 0)`:
      `ck_transactions_amount` (`> 0`), `ck_transactions_currency` (`~ '^[A-Z]{3}$'`), `ck_transactions_note` (max 500),
      `fk_transactions_category_id … ON DELETE RESTRICT`, `ix_transactions_category_id`, `ix_transactions_booking_date`;
    - `transaction_tags(transaction_id, tag_id)`: `pk_transaction_tags (transaction_id, tag_id)`, both FKs `ON DELETE CASCADE`,
      `ix_transaction_tags_tag_id`; no other column (spec: deliberate deviation from 08).
  - Initial categories, same migration, literal ids `019b5000-0000-7000-8000-0000000000NN`:
    `EXPENSE` Casa, Spesa, Trasporti, Salute, Assicurazioni, Tasse, Svago, Viaggi, Abbigliamento, Regali, Altro;
    `INCOME` Stipendio, Rimborsi, Interessi e dividendi, Regali, Altro.
  - `public enum TransactionType { INCOME, EXPENSE }`.
  - `CategoryRequest(String name, TransactionType type)`, `CategoryResponse(UUID id, String name, TransactionType type, long transactionCount)`;
    `TagRequest(String name)`, `TagResponse(UUID id, String name, long transactionCount)`. Messages: "Inserisci un nome.",
    "Al massimo 50 caratteri.", "Scegli un tipo.".
  - `GET` (page, default size 100, sort `name`), `POST` (201 + `Location`), `PUT /{id}`, `DELETE /{id}` (204) on
    `/api/v1/categories` and `/api/v1/tags`.
  - Rules: names trimmed; duplicate ignoring case → `409` "Esiste già una categoria con questo nome." (within the same type) /
    "Esiste già un'etichetta con questo nome."; type changed with transactions → `409` "Il tipo non si può cambiare: la
    categoria ha dei movimenti."; category with transactions deleted → `409` "La categoria ha dei movimenti: spostali prima in
    un'altra categoria."; deleting a tag removes it from its transactions and keeps them; unknown id → `404`.
  - `Category` and `Tag` entities with package-private `getId()`, `getName()`, and `Category.getType()`, for Task 2.

- [ ] **Step 1: Write the failing tests** (setup as `PositionControllerIT`). Each test first deletes from `transactions` and
  `tags`, and the categories whose id does not start with `019b5000`; rows of `transactions` are inserted with `JdbcClient`.
  - `startsWithTheInitialCategories`: GET → `page.totalElements` 16; 11 `EXPENSE`, 5 `INCOME`; `transactionCount` 0.
  - `createsRenamesAndDeletesACategory`: POST `{" Animali ", EXPENSE}` → 201, name "Animali", `Location` ends with the id; PUT
    "Cane" → 200; DELETE → 204, then PUT → 404.
  - `sameNameIsAllowedOnlyAcrossTypes`: POST `{"casa", EXPENSE}` → 409 with the message above; `{"Casa", INCOME}` → 201.
  - `usedCategoryIsLocked` (on a category the test creates, so the initial ones stay as they are): one transaction → PUT with the other type 409; PUT with a new name 200 and `transactionCount` 1; DELETE 409.
  - `rejectsInvalidCategory`: `{"name":" ","type":null}` → 400, fields `name` and `type`; 51 characters → 400 `name`.
  - `createsRenamesAndDeletesATag`; `rejectsDuplicateTagIgnoringCase` ("Grecia", "GRECIA" → 409).
  - `deletingATagKeepsItsTransactions`: one tagged transaction → DELETE 204; the transaction exists, `transaction_tags` is empty.
  - `requiresLogin` for both lists: 401.
- [ ] **Step 2:** `cd backend && ./mvnw verify -Dit.test='CategoryControllerIT,TagControllerIT'` → FAIL (classes missing).
- [ ] **Step 3:** Implement, following `Position*` (entity timestamps, `saveAndFlush` that maps the unique index to the 409,
  native `lower(name)` checks). Counts for a page: one grouped query for the ids of the page, not one per row.
- [ ] **Step 4:** Same command → PASS.
- [ ] **Step 5:** Commit `feat(transactions): manage categories and tags`.

### Task 2: Transactions API

**Files:**
- Create: `.../transactions/Transaction.java`, `TransactionRepository.java`, `TransactionService.java`, `TransactionController.java`,
  `dto/TransactionRequest.java`, `dto/TransactionResponse.java`, `dto/TransactionFilter.java`
- Create: `backend/src/main/resources/db/dev-data/V2026_12_22_1900__dev_transactions.sql`
- Test: `.../transactions/TransactionControllerIT.java`

**Interfaces:**
- Consumes: `Category`, `Tag` and their repositories (Task 1); `ExchangeRateRepository.isConvertible(String, LocalDate)` and
  `allowedCurrencies(LocalDate)`; `FieldErrorsException`, `BadRequestException`; `Clock`; SQL `to_chf`.
- Produces:
  - `TransactionRequest(LocalDate bookingDate, BigDecimal amount, String currency, UUID categoryId, List<String> tags, String note,
    Long version)`; `tags` absent → none; `version` ignored by POST, required by PUT.
  - `TransactionResponse(UUID id, LocalDate bookingDate, TransactionType type, BigDecimal amount, String currency, BigDecimal amountChf,
    Named category, List<Named> tags, String note, long version)` with nested `record Named(UUID id, String name)`; tags by name.
  - `TransactionFilter(LocalDate from, LocalDate to, TransactionType type, UUID categoryId, UUID tagId)`: query parameters, all
    optional, combined with AND, dates inclusive; `from > to` → `400` "Intervallo non valido.".
  - `GET /api/v1/transactions` (page, default size 50, sort `bookingDate,desc`, always then by `id,desc` so that pages are
    stable), `GET /{id}`, `POST` (201 + `Location`), `PUT /{id}`, `DELETE /{id}` (204).
  - Field errors:

    | Field | Rule | Message |
    |---|---|---|
    | `bookingDate` | required | "Inserisci una data." |
    | | after today | "La data non può essere nel futuro." |
    | | before 1999-01-01 | "Le date prima del 1999 non sono supportate." |
    | `amount` | required | "Inserisci un importo." |
    | | ≤ 0 | "Deve essere maggiore di zero." |
    | | over 15 integer or 4 decimal digits | "Troppe cifre." |
    | `currency` | blank | "Scegli una valuta." |
    | | not in `allowedCurrencies` (POST, or PUT that changes it) | "Valuta non disponibile." |
    | | not `isConvertible(currency, bookingDate)` | "Nessun cambio BCE per {currency} nei 14 giorni prima di questa data." |
    | `categoryId` | missing or unknown | "Scegli una categoria." |
    | `tags` | over 20; a blank or > 50-character name | "Al massimo 20 etichette."; "Da 1 a 50 caratteri." |
    | `note` | > 500 | "Al massimo 500 caratteri." |

  - `version` ≠ stored → `409` "Il movimento è stato modificato nel frattempo: ricarica la pagina.". Note trimmed, blank → `null`.

- [ ] **Step 1: Write the failing tests.** Fixed clock 2026-12-10 (`@TestBean`, as `SummaryIT`). Rates: 2026-11-02 CHF 0.93,
  USD 1.04; 2026-12-01 CHF 0.95, USD 1.00. Setup empties `transactions` and `tags`.
  - `convertsAtTheBookingDate`: EUR 100 on 2026-11-02 → `amountChf` "93.00"; USD 104 on 2026-11-03 (no rate that day) → "93.00";
    EUR 100 on 2026-12-01 → "95.00"; CHF 12.50 on 2026-11-20 → "12.50".
  - `refusesAnAmountItCannotConvert`: USD on 2026-11-20 (last rate 18 days before) → 400, field `currency`, nothing stored and no
    tag created from the request.
  - `typeIsTheOneOfTheCategory`: category Stipendio → `type` "INCOME".
  - `tagsAreFoundOrCreatedIgnoringCase`: existing tag "Grecia"; POST with `["grecia", " Estate ", "ESTATE"]` → 201, `tags[*].name` is
    `["Estate", "Grecia"]`, table `tags` has 2 rows.
  - `rejectsInvalidFields`, parameterized over the table above: status 400 and the exact field and message.
  - `updatesEverythingAndChecksTheVersion`: PUT with `version` 0 changing date, amount, category, tags, note → 200, `version` 1; the
    same PUT again → 409.
  - `keepsACurrencyNoLongerPublished`: a stored RUB transaction of 2022-02-25 with rates of that day; PUT changing only the note → 200.
  - `filters`: five transactions → each filter alone and `type` + `tagId` together return exactly the expected ids; `from > to` → 400.
  - `pagesAreStable`: three transactions of the same day, `size=2` → pages 0 and 1 contain three different ids, newest first.
  - `readsAndDeletes`: GET by id 200; DELETE 204; GET 404; its tag still exists.
  - `requiresLogin`: 401.
- [ ] **Step 2:** `./mvnw verify -Dit.test=TransactionControllerIT` → FAIL.
- [ ] **Step 3:** Implement.
  - Filters are JPA `Specification`s; `category` comes with an `@EntityGraph`, `tags` with `@BatchSize(size = 100)` (an entity graph
    on a collection would page in memory).
  - `amountChf`: one query per page, `select id, round(to_chf(amount, currency, booking_date), 2) from transactions where id in (:ids)`.
  - Tags: for each name `insert into tags … on conflict (lower(name)) do nothing`, then select by `lower(name)`; comparison in SQL
    only, because Java and PostgreSQL lower-case some letters differently. All field checks run before the first insert.
- [ ] **Step 4:** Same command → PASS.
- [ ] **Step 5:** Dev data: about 40 transactions from 2026-07-01 to 2026-12-21 in CHF, EUR and USD, income and expenses, tags
  "Vacanza Grecia" and "Auto". Start the app with profile `dev`; `GET /api/v1/transactions` lists them.
- [ ] **Step 6:** Commit `feat(transactions): record, edit and filter transactions`.

### Task 3: Reports API

**Files:**
- Create: `.../transactions/TransactionReportService.java`, `TransactionReportController.java`, `dto/MonthlyReport.java`,
  `dto/CategoryReport.java`, `dto/TagReport.java`
- Test: `.../transactions/TransactionReportIT.java`

**Interfaces:**
- Consumes: the schema (Task 1); `JdbcClient`, `Clock`, `BadRequestException`.
- Produces:
  - `GET /api/v1/transaction-reports/monthly?year=` (default: this year) → `MonthlyReport(int year, List<Month> months, BigDecimal incomeChf,
    BigDecimal expenseChf, BigDecimal balanceChf)`, `Month(YearMonth month, BigDecimal incomeChf, BigDecimal expenseChf, BigDecimal
    balanceChf)`; always 12 months, "0.00" where empty; year outside 1999…this year → `400` "Anno non valido.".
  - `GET …/by-category?type=&from=&to=` (`type` required) → `CategoryReport(List<Row> categories, BigDecimal totalChf)`,
    `Row(UUID id, String name, BigDecimal totalChf)`; only categories with transactions, largest first, then by name.
  - `GET …/by-tag?from=&to=` → `TagReport(List<Row> tags)`, `Row(UUID id, String name, BigDecimal incomeChf, BigDecimal expenseChf)`;
    only tags with transactions, largest expense first, then by name.
  - Dates optional and inclusive; `from > to` → `400` "Intervallo non valido.". Expenses are positive numbers; balance = income − expense.

- [ ] **Step 1: Write the failing tests.** Clock and rates as Task 2. Data: Stipendio CHF 5000 on 2026-11-25; Spesa EUR 100 on 2026-11-02;
  Viaggi USD 104 on 2026-11-03 [Grecia]; Viaggi EUR 200 on 2026-12-01 [Grecia, Estate]; Rimborsi CHF 50 on 2026-12-05 [Grecia].
  - `monthly`: 12 months; November 5000.00 / 186.00 / 4814.00; December 50.00 / 190.00 / −140.00; January all "0.00"; year 5050.00 /
    376.00 / 4674.00. `year=2025` → all "0.00". `year=1998` and `year=2027` → 400.
  - `byCategory`: `EXPENSE` → Viaggi "283.00", Spesa "93.00", total "376.00"; `to=2026-11-30` → total "186.00", first row Spesa (equal
    totals, by name).
  - `byTag`: Grecia 50.00 / 283.00, then Estate 0.00 / 190.00; `from=2026-12-01` → Estate (190.00) and Grecia (190.00), by name.
  - `roundsTheSumNotTheRows`: only two EUR 0.50 on 2026-11-02 (0.465 each) → November expense "0.93".
  - `requiresLogin` for the three URLs: 401.
- [ ] **Step 2:** `./mvnw verify -Dit.test=TransactionReportIT` → FAIL.
- [ ] **Step 3:** Implement: one SQL statement per report, `sum(…) filter (where c.type = 'INCOME')` for the split; the year's total from the
  same unrounded sums (`grouping sets` or a second aggregate), never from rounded months.
- [ ] **Step 4:** Same command → PASS; then the whole `./mvnw verify` → BUILD SUCCESS.
- [ ] **Step 5:** Commit `feat(transactions): reports by month, category and tag`.

### Task 4: Settings page: categories and tags

**Files:**
- Create: `frontend/src/components/Field.tsx`, `frontend/src/api/errors.ts`
- Create: `frontend/src/features/transactions/types.ts`, `api.ts`, `SettingsPage.tsx`
- Modify: `frontend/src/features/net-worth/PositionsPage.tsx` (use the extracted parts), `api/client.ts` (`allPages`, type `Page`, moved
  from `net-worth/types.ts`), `App.tsx`
- Test: `frontend/src/features/transactions/SettingsPage.test.tsx`, `frontend/src/api/client.test.ts`

**Interfaces:**
- Consumes: the Task 1 endpoints; `Modal` (with `busy`), `Card`, `Button`, `ErrorAlert`, `EmptyState`, `Loading`, `PageHeader`.
- Produces:
  - `Field({ label, error, children })`, where `children: (attrs: { id; className: "input"; "aria-invalid"?; "aria-describedby"? }) =>
    ReactNode`; `fieldError(error, field)` and `formError(error)` in `api/errors.ts`. Both are today's code of `PositionsPage`,
    moved without a change in behaviour.
  - `allPages<T>(path: string): Promise<T[]>`: reads `?size=100&page=N` until `totalPages`, so no category or tag is ever missing.
  - `types.ts`: `TransactionType`, `Category`, `Tag`, `Transaction`, `TransactionInput`, `MonthlyReport`, `CategoryReport`, `TagReport`
    (the DTOs, amounts as `string`); `TRANSACTION_TYPES = ["EXPENSE", "INCOME"]`; `TRANSACTION_TYPE_LABELS = { EXPENSE: "Uscita", INCOME: "Entrata" }`.
  - Hooks under the query key `["transactions"]`, which every mutation invalidates as a whole: `useCategories()`, `useSaveCategory()`
    (POST without `id`, PUT with it), `useDeleteCategory()`, and the same three for tags.

- [ ] **Step 1:** Extract `Field`, `fieldError`, `formError`; `npm test` → green with `PositionsPage.test.tsx` **unmodified**.
- [ ] **Step 2: Write the failing tests:**
  - `client.test.ts`: `allPages` with `totalPages` 2 → both pages' items, two requests; with one page → one request.
  - `lists categories by type and tags`: headings "Uscite", "Entrate", "Etichette", each item under its own.
  - `creates a category`: "Nuova categoria" → dialog with Nome and Tipo → POST `{name, type}`; the dialog closes.
  - `locks the type of a used category`: `transactionCount` 3 → Tipo disabled, text "Il tipo non si cambia: la categoria ha dei movimenti.".
  - `shows why a category cannot be deleted`: DELETE answers 409 → its `detail` in an alert.
  - `asks before deleting a tag`: `transactionCount` 12 → `confirm` called with "Eliminare l'etichetta Auto? Verrà tolta da 12
    movimenti."; declined → no request. With 1 → "da 1 movimento."; with 0 → no second sentence.
  - `has no axe violations`, with the dialog open too.
- [ ] **Step 3:** Run them → FAIL. Implement `SettingsPage`: title "Impostazioni"; card "Categorie" ("Nuova categoria", two groups), card
  "Etichette" ("Nuova etichetta"); rows with "Modifica" and "Elimina" and accessible names ("Modifica Casa"), as in `PositionsPage`.
  Route `/impostazioni`.
- [ ] **Step 4:** `npm run lint && npm run typecheck && npm test && npm run build` → all green.
- [ ] **Step 5:** Commit `feat(transactions): settings page for categories and tags`.

### Task 5: Transactions page

**Files:**
- Create: `frontend/src/features/transactions/TransactionsPage.tsx`, `TransactionForm.tsx`, `TagInput.tsx`
- Modify: `frontend/src/features/transactions/api.ts`, `frontend/src/format.ts`, `features/currencies/useCurrencies.ts`,
  `net-worth/PositionsPage.tsx`, `App.tsx`
- Test: `TransactionsPage.test.tsx`, `TransactionForm.test.tsx`, `frontend/src/format.test.ts`

**Interfaces:**
- Consumes: Tasks 2 and 4.
- Produces:
  - `formatSignedAmount(amount: string, type: TransactionType): string`: 2 to 4 decimals, `"−45.90"` for an expense, `"+45.90"` for income.
  - `useCurrencyOptions(current: string): string[]`: the allowed currencies, plus `current` first when it is no longer among them (today's
    code of `PositionForm`, moved).
  - `useTransactions(filter, page)`, `useSaveTransaction()`, `useDeleteTransaction()`; the list keeps the previous page while the next loads.
  - `TransactionForm({ initial?: Transaction, onDone })`; `TagInput({ value: string[], onChange, text, onTextChange, suggestions, attrs })`:
    the form owns `text`, so it can save a tag that was not confirmed.

- [ ] **Step 1: Write the failing tests.** `format.test.ts`: the two examples above, and `"0.1234"` → `"−0.1234"`. Form:
  - `starts as an expense of today in CHF`: Tipo "Uscita", Valuta CHF, Data today; the focus is on the first field.
  - `offers only the categories of the type`: choosing "Entrata" → Categoria is empty again and lists only `INCOME` ones.
  - `sends what was typed`: "1’234,50" → POST `amount` "1234.50"; `note` "" → `null`; the dialog closes.
  - `shows a wrong amount without a request`: "12a" → "Importo non valido." on the field, no POST.
  - `adds and removes tags`: Enter adds "Grecia" and does not submit; "Aggiungi" does the same; "grecia" again adds nothing; "Togli Grecia" removes it.
  - `savesTheTagStillInTheField`: type "Estate", press "Salva" → `tags` contains "Estate".
  - `shows server errors on their fields`: 400 on `currency` → the message is described by the Valuta select.
  - `editKeepsACurrencyNotInTheList`: a RUB transaction → Valuta shows RUB; PUT carries `version`.

  Page:
  - `shows each transaction with sign and type`: expense EUR 45.90 → "−45.90 EUR", "Uscita", "42.69 CHF", category, tags, note, date
    "02.11.2026"; a CHF transaction shows its amount once.
  - `filters through the URL`: choosing a category at `?page=2` → request with `categoryId` and page 0; opening `?type=INCOME&tagId=…` sends both.
  - `changing the type clears the category filter`; `an inverted period shows "Intervallo non valido." and asks nothing`.
  - `pages`: "Pagina 1 di 3", "Precedente" disabled, "Successiva" requests page 1.
  - `goesBackWhenThePageNoLongerExists`: `?page=1` answers empty with `totalPages` 1 → page 0 is requested and shown.
  - `asks before deleting`: `confirm` "Eliminare il movimento del 02.11.2026 (Spesa, −45.90 EUR)?"; accepted → DELETE.
  - `tells an empty app from an empty filter`: "Nessun movimento." / "Nessun movimento con questi filtri." with "Togli i filtri".
  - `has no axe violations`, with the form open too.
- [ ] **Step 2:** Run them → FAIL.
- [ ] **Step 3:** Implement. The list is a `<ul>` of rows that wrap on phones, not a table; `TagInput` uses a native `<datalist>` for the
  suggestions; filters Dal, Al, Tipo, Categoria (grouped by type), Etichetta. The form's order: Tipo (two radio buttons), Importo, Valuta,
  Data (`min` 1999-01-01, `max` today), Categoria, Etichette, Nota. Route `/movimenti`.
- [ ] **Step 4:** All four frontend checks → green.
- [ ] **Step 5:** Commit `feat(transactions): list, filter and enter transactions`.

### Task 6: Reports page

**Files:**
- Create: `frontend/src/components/chart.tsx` (moved from `NetWorthCharts.tsx`: `Chart`, `axisProps`, `tooltipProps`, `activeDot`, the ticks and the
  colour constants), `frontend/src/features/transactions/ReportPage.tsx`, `ReportCharts.tsx`
- Modify: `net-worth/NetWorthCharts.tsx`, `features/transactions/api.ts`, `App.tsx`; delete `components/ComingSoon.tsx` (last use gone)
- Test: `ReportPage.test.tsx`

**Interfaces:**
- Consumes: Tasks 3–5; `RatesAsOf`; `TableScroll`; `formatChf`, `formatSignedChf`.
- Produces: `useMonthlyReport(year)`, `useCategoryReport(type, from, to)`, `useTagReport(from, to)`.

- [ ] **Step 1:** Move the shared chart parts; `NetWorthPage.test.tsx` **unmodified** stays green.
- [ ] **Step 2: Write the failing tests** (data of Task 3):
  - `shows the year by month`: table "Entrate e uscite 2026" with 12 rows and "Totale"; December's Saldo "−140.00"; the total's "+4’674.00".
  - `changes year`: "Anno precedente" → requests `year=2025` and the category period of 2025; "Anno successivo" disabled this year.
  - `shows categories of the period`: defaults to Uscite and to 1 January – 31 December of the year; choosing "Entrate" requests `type=INCOME`.
  - `shows tags over all time by default`: request without dates; the note "Un movimento con più etichette conta in ognuna: la somma non
    è il totale." is shown.
  - `an inverted period shows "Intervallo non valido." and asks nothing`, in both sections.
  - `empty states`: "Nessun movimento nel 2026.", "Nessun movimento in questo periodo.".
  - `each report fails on its own`: by-tag answers 500 → its error is shown and the other two reports stay.
  - `has no axe violations`.
- [ ] **Step 3:** Run them → FAIL. Load the `dataviz` skill, then implement three cards: monthly bars Entrate (`--series-1`) and Uscite
  (`--series-2`) side by side with the Saldo as a line (`--ink`) on the same CHF axis, plus legend; horizontal bars by category; table by
  tag. Each chart has its table. `RatesAsOf` under the title. Route `/movimenti/report`.
- [ ] **Step 4:** All four frontend checks → green.
- [ ] **Step 5:** Commit `feat(transactions): reports page`.

### Task 7: Check in a real browser, docs

- [ ] **Step 1:** Run backend (`dev`) and frontend. With a temporary Playwright script, not committed, at 320, 390, 1024 and 1280 px, light and dark,
  on `/movimenti`, `/movimenti/report`, `/impostazioni`: no page wider than the screen, no console error; also with a 50-character
  category, 20 tags, a 500-character note without spaces and an amount of 123456789.12.
- [ ] **Step 2:** In the same script, by keyboard only: create a transaction with a new tag, find it with the tag filter, see it in the reports, edit
  it, delete it. Then delete the tag. Expected: the dev data equals the data before.
- [ ] **Step 3:** Look at the screenshots; fix what is unreadable, with a unit test where jsdom can see it.
- [ ] **Step 4:** `CHANGELOG.md`, `[Unreleased]` → `Added`: "Income and expenses: transactions in any currency with ECB rates, with category, tags and
  note, and filters by period, type, category and tag.", "Reports in CHF: income and expenses by month, by category and by tag.",
  "Settings: manage categories and tags."; the navigation line no longer says "pages coming in the next releases".
  `docs/privacy.md`: the transactions row already matches; update "Last reviewed".
- [ ] **Step 5:** `./mvnw verify` and the four frontend checks → green. Commit `docs: changelog and privacy review for transactions`.

## Out of scope

CSV import (separate design), budgets, recurring transactions, attachments, export, sorting controls in the list.
