import { type FormEvent, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { ApiError } from "../../api/client";
import {
  addMonths,
  currentMonth,
  formatChf,
  formatMonth,
  formatNumber,
  formatPercent,
  formatSignedChf,
  parseDecimal,
  shortMonth,
} from "../../format";
import { RatesAsOf } from "../currencies/RatesAsOf";
import { useMonth, useSaveMonth } from "./api";
import {
  type MonthResponse,
  type MonthRow,
  type MonthValue,
  TYPE_LABELS,
} from "./types";

type Field = "quantity" | "price" | "value";
type Inputs = Record<string, Record<Field, string>>;
/** Keyed by positionId (a whole row) or positionId.field. */
type Errors = Record<string, string>;

const FIELDS: Field[] = ["quantity", "price", "value"];
const DECIMALS: Record<Field, number> = { quantity: 10, price: 8, value: 4 };
const LABELS: Record<Field, string> = {
  quantity: "Quantità",
  price: "Prezzo",
  value: "Valore",
};

const isMonth = (month: string | undefined): month is string =>
  !!month &&
  /^\d{4}-(0[1-9]|1[0-2])$/.test(month) &&
  month >= "1999-01" &&
  month <= currentMonth();

const chf = (amount: string | null) =>
  amount === null ? "—" : formatChf(amount);

function delta(amount: string | null, percent: string | null) {
  if (amount === null) return "—";
  return percent === null
    ? formatSignedChf(amount)
    : `${formatSignedChf(amount)} (${formatPercent(percent)})`;
}

function initialInputs(rows: MonthRow[]): Inputs {
  return Object.fromEntries(
    rows.map((row) => [
      row.positionId,
      Object.fromEntries(
        FIELDS.map((field) => {
          const shown =
            row.entryMode === "TOTAL" ? field === "value" : field !== "value";
          const amount = row[field];
          return [
            field,
            shown && amount !== null
              ? formatNumber(amount, DECIMALS[field])
              : "",
          ];
        }),
      ) as Record<Field, string>,
    ]),
  );
}

/** "values[1].price" → { index: 1, field: "price" }; "values[1]" → field undefined. */
function parseErrorField(field: string) {
  const match = /^values\[(\d+)\](?:\.(\w+))?$/.exec(field);
  return match ? { index: Number(match[1]), field: match[2] } : null;
}

function MonthForm({ month, data }: { month: string; data: MonthResponse }) {
  const save = useSaveMonth(month);
  const [inputs, setInputs] = useState(() => initialInputs(data.rows));
  const [errors, setErrors] = useState<Errors>({});
  const [failure, setFailure] = useState<string | null>(null);

  function change(positionId: string, field: Field, text: string) {
    setInputs({
      ...inputs,
      [positionId]: { ...inputs[positionId], [field]: text },
    });
    save.reset();
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const found: Errors = {};
    const values: MonthValue[] = [];
    for (const row of data.rows) {
      const parsed = Object.fromEntries(
        FIELDS.map((field) => {
          const result = parseDecimal(inputs[row.positionId][field]);
          if (result === "invalid")
            found[`${row.positionId}.${field}`] = "Numero non valido.";
          return [field, result === "invalid" ? null : result];
        }),
      ) as Record<Field, string | null>;
      if (FIELDS.some((field) => parsed[field] !== null))
        values.push({ positionId: row.positionId, ...parsed });
    }
    setErrors(found);
    setFailure(null);
    if (Object.keys(found).length > 0) return;
    save.mutate(values, {
      onError: (error) => {
        if (!(error instanceof ApiError) || error.errors.length === 0) {
          setFailure(
            error instanceof ApiError && error.status < 500
              ? error.detail
              : "Salvataggio non riuscito. Riprova.",
          );
          return;
        }
        const mapped: Errors = {};
        for (const e of error.errors) {
          const at = parseErrorField(e.field);
          const sent = at && values[at.index];
          if (!sent) continue;
          mapped[
            at.field ? `${sent.positionId}.${at.field}` : sent.positionId
          ] = e.message;
        }
        setErrors(mapped);
      },
    });
  }

  function input(row: MonthRow, field: Field) {
    const key = `${row.positionId}.${field}`;
    const describedBy = [
      errors[key] && `${key}-error`,
      errors[row.positionId] && `${row.positionId}-error`,
    ]
      .filter(Boolean)
      .join(" ");
    return (
      <>
        <input
          className="amount"
          inputMode="decimal"
          aria-label={`${LABELS[field]} ${row.name}`}
          aria-invalid={
            errors[key] || errors[row.positionId] ? true : undefined
          }
          aria-describedby={describedBy || undefined}
          value={inputs[row.positionId][field]}
          onChange={(e) => change(row.positionId, field, e.target.value)}
        />
        {errors[key] && (
          <p id={`${key}-error`} className="error">
            {errors[key]}
          </p>
        )}
      </>
    );
  }

  /** quantity × price as typed: display only, the server computes the stored value. */
  function computed(row: MonthRow) {
    const quantity = parseDecimal(inputs[row.positionId].quantity);
    const price = parseDecimal(inputs[row.positionId].price);
    if (!quantity || !price || quantity === "invalid" || price === "invalid")
      return "—";
    return formatChf(String(Number(quantity) * Number(price)));
  }

  if (data.rows.length === 0)
    return (
      <p>
        Nessuna posizione attiva.{" "}
        <Link to="/patrimonio/posizioni">Aggiungi una posizione</Link>
      </p>
    );

  return (
    <form onSubmit={onSubmit} aria-label={`Valori di ${formatMonth(month)}`}>
      {data.prefilled && data.prefilledFrom && (
        <p className="hint">
          Valori copiati da {formatMonth(data.prefilledFrom)}, aggiornali e
          salva
        </p>
      )}
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th scope="col">Posizione</th>
              <th scope="col">Tipo</th>
              <th scope="col">
                <abbr title="Valuta">Val.</abbr>
              </th>
              <th scope="col">Quantità</th>
              <th scope="col">Prezzo</th>
              <th scope="col">Valore</th>
              <th scope="col" className="number">
                in CHF
              </th>
              <th scope="col" className="number">
                Δ vs {shortMonth(addMonths(month, -1))}
              </th>
            </tr>
          </thead>
          <tbody>
            {data.rows.map((row) => (
              <tr key={row.positionId}>
                <th scope="row">
                  {row.name}
                  {row.archived && <span className="hint"> (archiviata)</span>}
                  {errors[row.positionId] && (
                    <p id={`${row.positionId}-error`} className="error">
                      {errors[row.positionId]}
                    </p>
                  )}
                </th>
                <td>{TYPE_LABELS[row.type]}</td>
                <td>{row.currency}</td>
                {row.entryMode === "QUANTITY_PRICE" ? (
                  <>
                    <td>{input(row, "quantity")}</td>
                    <td>{input(row, "price")}</td>
                    <td className="number">{computed(row)}</td>
                  </>
                ) : (
                  <>
                    <td>—</td>
                    <td>—</td>
                    <td>{input(row, "value")}</td>
                  </>
                )}
                <td className="number">{chf(row.valueChf)}</td>
                <td className="number">
                  {delta(row.deltaChf, row.deltaPercent)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" colSpan={6}>
                Totale
              </th>
              <td className="number">{chf(data.totalChf)}</td>
              <td className="number">
                {delta(data.deltaChf, data.deltaPercent)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
      <p className="hint">Il delta include l'effetto del cambio.</p>
      <RatesAsOf />
      {failure && (
        <p role="alert" className="error">
          {failure}
        </p>
      )}
      <div className="actions">
        <button type="submit" disabled={save.isPending}>
          Salva
        </button>
        <output>{save.isSuccess ? "Mese salvato." : ""}</output>
      </div>
    </form>
  );
}

export function MonthEntryPage() {
  const { month } = useParams();
  const navigate = useNavigate();
  const valid = isMonth(month);
  const query = useMonth(valid ? month : null);

  if (!valid)
    return (
      <>
        <h1>Patrimonio</h1>
        <p role="alert" className="error">
          Mese non valido.
        </p>
        <Link to={`/patrimonio/${currentMonth()}`}>Vai al mese corrente</Link>
      </>
    );

  return (
    <>
      <h1>Patrimonio — {formatMonth(month)}</h1>
      <div className="field month-picker">
        <label htmlFor="month">Mese</label>
        <input
          id="month"
          type="month"
          min="1999-01"
          max={currentMonth()}
          value={month}
          onChange={(e) =>
            isMonth(e.target.value) && navigate(`/patrimonio/${e.target.value}`)
          }
        />
      </div>
      {query.isPending ? (
        <p>Caricamento…</p>
      ) : query.isError ? (
        <p role="alert" className="error">
          {query.error instanceof ApiError && query.error.status < 500
            ? query.error.detail
            : "Impossibile caricare il mese."}
        </p>
      ) : (
        // A new month starts a new form with its own inputs.
        <MonthForm key={month} month={month} data={query.data} />
      )}
    </>
  );
}
