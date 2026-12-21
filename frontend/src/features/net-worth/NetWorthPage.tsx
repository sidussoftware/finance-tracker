import { useState } from "react";
import { Link } from "react-router";
import {
  addMonths,
  currentMonth,
  formatChf,
  formatDelta,
  formatMonth,
  formatNumber,
  shortMonth,
} from "../../format";
import { TableScroll } from "../../components/TableScroll";
import { RatesAsOf } from "../currencies/RatesAsOf";
import { useMonth, useSummary } from "./api";
import { ByTypeChart, CompositionChart, TotalChart } from "./NetWorthCharts";
import { TYPE_LABELS } from "./types";

function Positions({ month }: { month: string }) {
  const query = useMonth(month);
  const caption = `Posizioni, ${formatMonth(month)}`;
  if (query.isPending) return <p>Caricamento…</p>;
  if (query.isError)
    return (
      <p role="alert" className="error">
        Impossibile caricare le posizioni del mese.
      </p>
    );
  return (
    <TableScroll label={caption}>
      <table>
        <caption>{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Posizione</th>
            <th scope="col">Tipo</th>
            <th scope="col" className="number">
              Valore
            </th>
            <th scope="col" className="number">
              in CHF
            </th>
            <th scope="col" className="number">
              Δ
            </th>
          </tr>
        </thead>
        <tbody>
          {query.data.rows
            .filter((row) => row.value !== null)
            .map((row) => (
              <tr key={row.positionId}>
                <th scope="row">{row.name}</th>
                <td>{TYPE_LABELS[row.type]}</td>
                <td className="number">
                  {formatNumber(row.value!, 4)} {row.currency}
                </td>
                <td className="number">
                  {row.valueChf === null ? "—" : formatChf(row.valueChf)}
                </td>
                <td className="number">
                  {formatDelta(row.deltaChf, row.deltaPercent)}
                </td>
              </tr>
            ))}
        </tbody>
      </table>
    </TableScroll>
  );
}

export function NetWorthPage() {
  const summary = useSummary();
  const [selected, setSelected] = useState<string | null>(null);
  const months = summary.data?.months ?? [];
  const latest = months.at(-1);
  const shown = months.find((m) => m.month === selected) ?? latest;

  return (
    <>
      <h1>Patrimonio</h1>
      <ul className="links">
        <li>
          <Link to={`/patrimonio/${currentMonth()}`}>Inserisci mese</Link>
        </li>
        <li>
          <Link to="/patrimonio/posizioni">Posizioni</Link>
        </li>
      </ul>
      <RatesAsOf />
      {summary.isPending ? (
        <p>Caricamento…</p>
      ) : summary.isError ? (
        <p role="alert" className="error">
          Impossibile caricare il patrimonio.
        </p>
      ) : !latest || !shown ? (
        <p>Nessun mese inserito.</p>
      ) : (
        <>
          <section aria-label="Totale" className="hero">
            <p className="hero-label">
              Totale {formatMonth(latest.month)} (CHF)
            </p>
            <p className="hero-value">{formatChf(latest.totalChf)}</p>
            {latest.deltaChf !== null && (
              <p>
                {formatDelta(latest.deltaChf, latest.deltaPercent)} vs{" "}
                {shortMonth(addMonths(latest.month, -1))}
              </p>
            )}
            <p className="hint">Il delta include l'effetto del cambio.</p>
          </section>
          <TotalChart months={months} />
          <section aria-labelledby="month-detail">
            <h2 id="month-detail">Dettaglio del mese</h2>
            <div className="field month-picker">
              <label htmlFor="overview-month">Mese</label>
              <select
                id="overview-month"
                value={shown.month}
                onChange={(e) => setSelected(e.target.value)}
              >
                {[...months].reverse().map((m) => (
                  <option key={m.month} value={m.month}>
                    {formatMonth(m.month)}
                  </option>
                ))}
              </select>
            </div>
            <CompositionChart month={shown} />
            <Positions month={shown.month} />
          </section>
          <ByTypeChart months={months} />
        </>
      )}
    </>
  );
}
