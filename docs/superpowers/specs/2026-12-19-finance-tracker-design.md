# Finance Tracker — Design

Data: 2026-12-19 · Stato: bozza da approvare

## Intento

Un'app web personale, usata **da una sola persona** (il proprietario), per due cose indipendenti:

1. **Patrimonio**: ogni mese il proprietario registra il valore di ciò che possiede (conti, ETF, azioni, …)
   e vede quanto è cambiato rispetto al mese prima, in assoluto e in %, la suddivisione per tipo e l'andamento.
2. **Entrate e uscite**: una contabilità semplice dei movimenti, con categoria ed etichette, e grafici.

Gli importi possono essere in valute diverse; tutti i totali e i grafici sono in **CHF**, convertiti con i
cambi della **BCE**.

Il progetto segue integralmente [`LuuckA21/project-standards`](https://github.com/LuuckA21/project-standards)
(stack, struttura, API, database, sicurezza, deploy, backup). Questo documento descrive solo ciò che è
specifico dell'app; dove non dice nulla, valgono gli standard.

## Obiettivi

- Inserire i valori di un mese in pochi minuti: il mese nuovo parte precompilato dal precedente.
- Vedere a colpo d'occhio patrimonio totale in CHF, delta mensile (CHF e %), composizione per tipo, andamento.
- Registrare entrate/uscite a mano e vederle per mese, per categoria e per etichetta.
- Totali sempre corretti in CHF, anche con movimenti e posizioni in altre valute.

## Non-obiettivi (per ora)

- Più utenti, registrazione, reset password via email.
- Debiti / patrimonio netto.
- Collegamento tra movimenti e patrimonio: sono due parti **indipendenti**; una spesa non cambia nessun saldo.
- Quotazioni automatiche di ETF/azioni/crypto: prezzi e saldi si inseriscono a mano.
- Budget, movimenti ricorrenti, valuta di riferimento diversa da CHF, più lingue.
- **Import CSV dell'estratto conto**: previsto in una versione successiva, con un design a parte.

## Anti-obiettivi (sarebbe un fallimento anche se "funziona")

- Un totale in CHF sbagliato **in silenzio** (per esempio perché manca un cambio).
- Perdere dati: valgono i backup della guida 01 fin dal primo deploy.
- Un inserimento mensile che richiede di ribattere ogni volta tutto da zero.

## Vincoli

- Stack e regole dagli standard: Spring Boot 4 / Java 25 / Maven / PostgreSQL 17 / Flyway in `backend/`,
  React + TypeScript + Vite in `frontend/`, una sola immagine Docker su Hetzner (04, 05, 10, 11).
- API sotto `/api/v1`, errori Problem Details, DTO `record`, liste paginate, importi `BigDecimal` serializzati
  come stringa (07).
- DB: tabelle plurali `snake_case`, id UUID v7, `created_at`/`updated_at` UTC, FK indicizzate, cancellazioni
  fisiche, migrazioni Flyway con versione a timestamp (08).
- Interfaccia **solo in italiano**; numeri e date in formato `it-CH` (`12'400.00`, `19.12.2026`). WCAG 2.2 AA (11).
- I cambi BCE arrivano da `www.ecb.europa.eu`: raggiungibile dal server di produzione; nei test si usano file
  di esempio, mai la rete.

## Approcci considerati (conversione in CHF)

| | Come | Pro | Contro |
|---|------|-----|--------|
| **A. In lettura** ✅ scelto | Si salvano solo importo e valuta originali; il CHF lo calcola la query del report con il cambio BCE valido a quella data | Un solo dato vero; correggere data/valuta o ricevere un cambio in ritardo dà subito totali giusti | Query dei report un po' più complesse (irrilevante con i volumi di una persona) |
| B. All'inserimento | Si salva anche l'importo in CHF e il cambio usato | Report = somme semplici | Un movimento inserito prima della pubblicazione BCE (≈16:00) resta col cambio di ieri; due dati che possono divergere |
| C. Servizio esterno a ogni richiesta | — | — | Scartato: aprire una pagina dipenderebbe da un sito di terzi |

Il proprietario ha scelto **A**.

Fuori discussione per via degli standard: altri stack o un'app solo-frontend.

## Design

### Accesso (un solo utente)

- Nessuna tabella utenti. L'unico utente è definito da variabili d'ambiente:
  `APP_OWNER_USERNAME` e `APP_OWNER_PASSWORD_HASH` con l'hash bcrypt nel formato
  `{bcrypt}$2a$...` (mai la password in chiaro nel `.env`). Se mancano, l'app non parte. Il README spiega come generare l'hash e che nel
  `.env` del server il valore va tra apici singoli, altrimenti Docker Compose interpreta i `$` come variabili.
- Login/logout/me come da standard 07: `POST /api/v1/auth/login` (JSON), `POST /api/v1/auth/logout`,
  `GET /api/v1/auth/me`; sessione in DB con Spring Session JDBC; CSRF attivo; `401` per le API.
- Tutto `/api/**` richiede login; solo l'app shell e i file statici sono pubblici.
- Rate limit del login al proxy (Nginx Proxy Manager, guida 03/05).
- Poiché c'è un solo utente, le tabelle non hanno `user_id` e non servono controlli di proprietà.

### Cambi BCE

**Fonte.** La BCE pubblica ogni giorno lavorativo, verso le 16:00 CET, i cambi di ~30 valute **contro l'euro**
(1 EUR = x valuta). File XML:
- storico completo dal 1999: `https://www.ecb.europa.eu/stats/eurofxref/eurofxref-hist.xml`
- ultimi 90 giorni: `https://www.ecb.europa.eu/stats/eurofxref/eurofxref-hist-90d.xml`

**Tabella `exchange_rates`**: `id`, `rate_date date`, `currency char(3)`, `rate numeric(19,6)` (unità di
`currency` per 1 EUR, `> 0`), `created_at`, `updated_at`. Vincolo `uq_exchange_rates_rate_date_currency`.
L'euro non ha righe: vale sempre 1.

**Scarico.**
- All'avvio dell'app, se la tabella è vuota **o non contiene cambi anteriori al 2000**: scarica lo storico
  completo. La seconda condizione copre il caso in cui il primo scarico dello storico fallisce e il giro
  giornaliero riempie la tabella solo con gli ultimi 90 giorni (scelta del designer).
- Ogni giorno alle 17:00 `Europe/Zurich` (e anche all'avvio): scarica gli ultimi 90 giorni. L'inserimento è
  idempotente (`ON CONFLICT DO NOTHING`), quindi i 90 giorni coprono da soli i giorni in cui l'app era spenta
  o lo scarico è fallito.
- Un errore di scarico si logga (e va a Sentry) e non blocca l'app; il giro successivo riprova.
- I cambi si aggiungono e non si cancellano mai.

**Valute ammesse** per posizioni e movimenti nuovi: `CHF`, `EUR` e ogni valuta con almeno un cambio negli
ultimi 14 giorni. Così spariscono dall'elenco le valute che la BCE non pubblica più (RUB dal 2022, BGN dal 2026,
CYP, SKK…). `GET /api/v1/currencies` restituisce l'elenco. Posizioni e movimenti già salvati in una valuta
poi uscita dall'elenco restano validi.

**Conversione** di un importo in valuta `X` alla data `d`:

```
rate(X, d) = 1 se X = EUR, altrimenti il rate di X con la rate_date più recente ≤ d
importo_CHF = importo × rate(CHF, d) / rate(X, d)
```

Per `X = CHF` il risultato è l'importo stesso: la conversione non va applicata. I calcoli restano in
`numeric`; si arrotonda a 2 decimali (half-up) solo negli importi CHF restituiti dall'API.

**Garanzia contro i totali sbagliati in silenzio** (scelte del designer):
- Non si può salvare un movimento o un valore in valuta diversa da CHF se, per quella valuta e per CHF, non
  esiste un cambio con `rate_date` tra `data − 14 giorni` e `data`: la richiesta risponde `400` con un errore
  sul campo `currency`. 14 giorni coprono le chiusure più lunghe della BCE (Natale, Pasqua) e bloccano sia le
  date anteriori al 1999 sia le valute non più pubblicate sia uno scarico rotto da settimane.
  Siccome i cambi non vengono mai cancellati, ciò che è stato salvato resta sempre convertibile.
- `GET /api/v1/currencies` restituisce anche `ratesAsOf`, la data dell'ultimo cambio scaricato. La UI la
  mostra ("Cambi BCE al 18.12.2026") in Patrimonio e nei Report, evidenziata come avviso quando è più vecchia di
  7 giorni: è il segnale visibile che lo scarico giornaliero non funziona.

### Patrimonio

**Tipi di posizione** (lista fissa, enum `UPPER_SNAKE` in API e DB) e come se ne inserisce il valore:

| Tipo | Etichetta UI | Inserimento |
|------|--------------|-------------|
| `CONTO` | Conto | totale |
| `ETF` | ETF | quantità × prezzo |
| `AZIONI` | Azioni | quantità × prezzo |
| `FONDI` | Fondi | quantità × prezzo |
| `CRYPTO` | Crypto | quantità × prezzo |
| `PREVIDENZA_3A` | Previdenza 3a | totale |
| `CASSA_PENSIONE` | Cassa pensione | totale |
| `IMMOBILI` | Immobili | totale |
| `ALTRO` | Altro | totale |

La modalità (totale / quantità × prezzo) **deriva dal tipo** nel codice; non è una colonna.

**Tabella `positions`**: `id`, `name text` (1–100 caratteri, univoco senza distinzione di maiuscole:
`uq_positions_name` su `lower(name)`), `type text` + `CHECK`, `currency char(3)`, `archived boolean not null
default false`, `version`, `created_at`, `updated_at`.

- Il nome si può sempre modificare. **Tipo e valuta non si possono modificare** se la posizione ha già dei
  valori (`409`): cambierebbero il significato dello storico.
- Una posizione con valori **non si cancella** (`409`, il messaggio suggerisce di archiviarla); senza valori si
  cancella fisicamente.
- **Archiviare** (e ripristinare): la posizione sparisce dai mesi nuovi e dalla precompilazione, ma resta nei
  mesi in cui ha valori.

**Tabella `position_values`**: `id`, `position_id` (FK, `ON DELETE RESTRICT`, indicizzata), `month date` (primo
giorno del mese, `CHECK` che sia il giorno 1), `quantity numeric(28,10) null`, `price numeric(19,8) null`,
`value numeric(19,4) not null`, `created_at`, `updated_at`. Vincoli:
- `uq_position_values_position_id_month`;
- `ck_position_values_quantity_price`: o `quantity` e `price` sono entrambi null (modalità totale), oppure
  entrambi presenti, `quantity ≥ 0`, `price ≥ 0` e `value = round(quantity * price, 4)`;
- `value ≥ 0` (niente debiti).

Il service calcola `value` per le posizioni a quantità × prezzo; il `CHECK` garantisce che non possa divergere.
Indice `ix_position_values_month`.

**Mese.** Si identifica come `YYYY-MM` nelle URL. Si possono inserire mesi passati (per caricare lo storico) e il
mese corrente, non mesi futuri.

- `GET /api/v1/net-worth/months/{YYYY-MM}` restituisce una riga per ogni posizione non archiviata, più quelle
  archiviate che hanno un valore in quel mese. Se il mese non ha ancora nessun valore, le righe sono
  **precompilate** con i valori dell'ultimo mese precedente che ne ha (la risposta indica `prefilled: true`,
  e la UI lo dice: "Valori copiati da Ottobre 2026, aggiornali e salva").
- `PUT /api/v1/net-worth/months/{YYYY-MM}` salva tutto il mese in una transazione: sostituisce i valori di quel
  mese con quelli inviati. Una riga lasciata vuota significa "nessun valore questo mese" (la posizione non
  c'era ancora, o è già chiusa); `0` è un valore valido.

**Conversione** in CHF: al cambio dell'ultimo giorno del mese (cioè l'ultimo cambio con `rate_date ≤` fine
mese). Per il mese in corso è di fatto l'ultimo cambio disponibile, e si aggiorna da solo.

**Delta.** Per ogni posizione e per il totale: differenza in CHF e in % rispetto al **mese di calendario
precedente**. Se il mese precedente non ha valori (o la posizione non c'era), il delta è "—"; se il valore
precedente è 0, la % è "—". Il delta include l'effetto del cambio; la UI lo dice in una nota sotto la tabella.

**Riepilogo.** `GET /api/v1/net-worth/summary?from=YYYY-MM&to=YYYY-MM` (default: ultimi 24 mesi) restituisce,
per ogni mese con valori: totale CHF, delta, totale CHF per tipo.

**Schermate.**
- *Patrimonio* (`/patrimonio`): totale dell'ultimo mese con dati e delta; grafico a linea del totale nel tempo;
  barre orizzontali della composizione per tipo nel mese scelto (CHF e % del totale); aree impilate per tipo
  nel tempo; tabella delle posizioni del mese con valore, CHF e delta. Pulsante "Inserisci mese".
- *Inserimento mese* (`/patrimonio/AAAA-MM`): la tabella dell'esempio sotto; per le posizioni a quantità ×
  prezzo si modificano quantità e prezzo e il valore si calcola mentre si digita; per le altre il valore.
  Selettore del mese; Salva.
- *Posizioni* (`/patrimonio/posizioni`): elenco con nome, tipo, valuta, stato; crea, rinomina, archivia /
  ripristina, cancella.

```
Patrimonio — Novembre 2026                                    [Salva]
Posizione        Tipo    Val.  Quantità   Prezzo    Valore      in CHF     Δ vs ott.
UBS privato      Conto   CHF       –         –     12'400.00   12'400.00   +350 (+2.9%)
VWCE             ETF     EUR      45     118.20     5'319.00    4'980.10   +210 (+4.4%)
Apple            Azioni  USD      10     231.50     2'315.00    2'040.30    −35 (−1.7%)
──────────────────────────────────────────────────────────────────────────────────────
Totale                                                         19'420.40   +525 (+2.8%)
```

### Entrate e uscite

**Tabella `categories`**: `id`, `name text` (1–50), `type text` + `CHECK (type IN ('INCOME','EXPENSE'))`,
`created_at`, `updated_at`; `uq_categories_type_name` su `(type, lower(name))`.

- Ogni categoria è di entrata o di uscita. Il **tipo del movimento è quello della sua categoria**: non c'è una
  colonna `type` sui movimenti, quindi non possono contraddirsi.
- Il tipo di una categoria non si modifica se ha movimenti (`409`); una categoria con movimenti non si
  cancella (`409`, il messaggio dice di spostare prima i movimenti).
- Categorie iniziali, inserite da una migrazione Flyway (sono dati reali, non dati di sviluppo):
  - uscite: Casa, Spesa, Trasporti, Salute, Assicurazioni, Tasse, Svago, Viaggi, Abbigliamento, Regali, Altro;
  - entrate: Stipendio, Rimborsi, Interessi e dividendi, Regali, Altro.

**Tabella `tags`** (etichette): `id`, `name text` (1–50), `created_at`, `updated_at`; `uq_tags_name` su
`lower(name)`. Si creano al volo dal modulo del movimento (scrivendo un nome nuovo); si rinominano e si
cancellano da una pagina apposita (cancellarne una la toglie dai movimenti, non cancella i movimenti).

**Tabella `transactions`** (movimenti): `id`, `booking_date date`, `amount numeric(19,4)` con
`CHECK (amount > 0)`, `currency char(3)`, `category_id` (FK `ON DELETE RESTRICT`, indicizzata),
`note text null` (max 500), `version`, `created_at`, `updated_at`. Indice `ix_transactions_booking_date`.

**Tabella `transaction_tags`**: `transaction_id` (FK `ON DELETE CASCADE`), `tag_id` (FK `ON DELETE CASCADE`,
indicizzata), chiave primaria composta `pk_transaction_tags (transaction_id, tag_id)`.
*Deviazione dallo standard 08 (id UUID su ogni tabella)*, scelta del designer: è una pura tabella di
collegamento senza dati propri, mappata con `@ManyToMany`; i motivi dello UUID (URL non indovinabili, id noto
prima dell'insert) qui non si applicano.

**API.**
- `GET/POST /api/v1/transactions`, `GET/PUT/DELETE /api/v1/transactions/{id}`.
  Filtri: `from`, `to` (date), `type`, `categoryId`, `tagId`; ordinamento predefinito `bookingDate,desc`;
  paginata. Ogni movimento in risposta include anche `amountChf`.
- `GET/POST /api/v1/categories`, `PUT/DELETE /api/v1/categories/{id}`; idem `/api/v1/tags`.
- `GET /api/v1/transaction-reports/monthly?year=YYYY` → per ogni mese: entrate, uscite, saldo (CHF).
- `GET /api/v1/transaction-reports/by-category?from=&to=&type=` → totale CHF per categoria.
- `GET /api/v1/transaction-reports/by-tag?from=&to=` → per etichetta: entrate e uscite in CHF. Senza date:
  tutto lo storico (per vedere, per esempio, il costo totale di "Vacanza Grecia").
  Un movimento con due etichette conta in entrambe: la somma delle etichette non è il totale, e la UI lo dice.

Ogni movimento si converte al cambio della sua `booking_date`.

**Schermate.**
- *Movimenti* (`/movimenti`): pulsante "Nuovo movimento"; elenco paginato con data, categoria, etichette, nota,
  importo originale e in CHF (entrate e uscite distinguibili anche senza colore: segno e testo); filtri per
  periodo, tipo, categoria, etichetta.
- *Modulo movimento*: tipo (Entrata/Uscita, filtra le categorie), importo, valuta (predefinita CHF), data
  (predefinita oggi), categoria, etichette (campo con suggerimenti e creazione), nota. Modifica e cancellazione
  (con conferma).
- *Report* (`/movimenti/report`): barre mensili entrate vs uscite dell'anno scelto con il saldo; barre
  orizzontali per categoria nel periodo; tabella per etichetta.
- *Categorie* ed *Etichette*: gestione semplice (elenco, crea, rinomina, cancella).

### Frontend

- Struttura per feature come da 11: `src/features/net-worth/`, `src/features/transactions/`,
  `src/features/auth/`; un solo client API (`src/api/client.ts`); TanStack Query e React Router.
- Grafici: **Recharts**, scelta del designer (componenti React, SVG). Ogni grafico ha accanto la tabella con
  gli stessi dati, che fa anche da alternativa accessibile; colori che non sono l'unico modo di distinguere
  le serie.
- Navigazione: Patrimonio · Movimenti · Report · Impostazioni (Posizioni, Categorie, Etichette) · Esci.

### Privacy

I dati sono solo del proprietario e li usa solo lui. `docs/privacy.md` dal template, breve: categorie di dati
(valori patrimoniali, movimenti), processori (Hetzner, storage S3 dei backup, Sentry senza PII), conservazione
(finché il proprietario non li cancella; backup 12 mesi). Lo scarico dei cambi BCE non invia dati personali.
Non servono informativa pubblica, export o cancellazione dell'account.

### Test (priorità degli standard 04)

- Integrazione con Testcontainers: conversione in CHF (EUR, CHF, USD, giorno festivo → ultimo cambio
  precedente), rifiuto del salvataggio senza cambio, salvataggio di un mese (sostituzione, precompilazione,
  vincolo `value = quantity × price`), delta e riepilogo, report per mese/categoria/etichetta, regole di
  cancellazione con `409`.
- Unit: parser XML BCE su file di esempio in `src/test/resources`; scarico idempotente.
- Frontend: client API, modulo movimento, inserimento mese (calcolo del valore, campi vuoti), `vitest-axe`.

## Ordine di consegna

Una PR piccola per passo (02), ciascuna con test e CI verde:

1. **Scheletro**: `new-project.sh --spring`, frontend Vite, Spotless, Spring Session JDBC, login con utente
   unico, SPA servita da Spring, layout con navigazione, CI.
2. **Cambi BCE**: tabella, scarico storico e giornaliero, `GET /currencies`, funzione di conversione.
3. **Patrimonio**: posizioni, inserimento mese, riepilogo e grafici.
4. **Messa online** (scelta del proprietario: subito dopo il patrimonio, così può iniziare a inserire i mesi):
   workflow `release.yml`/`deploy.yml`, `docker-compose.yml` e `.env.example` del server, `backup.sh` e primo
   test di ripristino, seguendo 01, 05 e 13. Passi che fa solo il proprietario (il piano li elenca come
   checklist): DNS, host nel proxy con il limite sui tentativi di login, repository dei backup, Bitwarden,
   secret di GitHub, e infine release e deploy. Dominio e server (con le porte) li indica il proprietario
   all'inizio di questo passo; finché mancano, i file usano segnaposto.
   Da qui in poi ci sono dati veri: ogni migrazione deve essere retrocompatibile (05).
5. **Entrate e uscite**: categorie, etichette, movimenti, report e grafici.
6. *(versione successiva)* Import CSV, con un design a parte.

## Lasciato al builder

- Layout e stile delle schermate entro gli standard 11 (WCAG 2.2 AA) e le descrizioni sopra.
- Nomi di classi, DTO e struttura interna dei package (per feature, 04).
- Dati di sviluppo in `db/dev-data/`: qualche posizione su più mesi e movimenti in CHF/EUR/USD.
- Dettagli dei grafici (assi, tooltip, palette) con la skill di data visualization.
