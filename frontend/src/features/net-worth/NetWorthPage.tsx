import { useState } from "react";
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
import {
  ButtonLink,
  Card,
  EmptyState,
  ErrorAlert,
  Loading,
  PageHeader,
} from "../../components/ui";
import { RatesAsOf } from "../currencies/RatesAsOf";
import { useMonth, useSummary } from "./api";
import { ByTypeChart, CompositionChart, TotalChart } from "./NetWorthCharts";
import { TYPE_LABELS } from "./types";

function Positions({ month }: { month: string }) {
  const query = useMonth(month);
  const caption = `Posizioni, ${formatMonth(month)}`;
  if (query.isPending) return <Loading />;
  if (query.isError)
    return <ErrorAlert>Impossibile caricare le posizioni del mese.</ErrorAlert>;
  return (
    <TableScroll label={caption}>
      <table className="data-table">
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

/** The sign is in the text too: the colour is never the only cue. */
function deltaColor(deltaChf: string) {
  const delta = Number(deltaChf);
  if (delta === 0) return "text-ink-2";
  return delta > 0 ? "text-good" : "text-bad";
}

export function NetWorthPage() {
  const summary = useSummary();
  const [selected, setSelected] = useState<string | null>(null);
  const months = summary.data?.months ?? [];
  const latest = months.at(-1);
  const shown = months.find((m) => m.month === selected) ?? latest;

  return (
    <>
      <PageHeader
        title="Patrimonio"
        actions={
          <>
            <ButtonLink to="/patrimonio/posizioni">Posizioni</ButtonLink>
            <ButtonLink to={`/patrimonio/${currentMonth()}`} variant="primary">
              Inserisci mese
            </ButtonLink>
          </>
        }
      />
      <div className="flex flex-col gap-4">
        <RatesAsOf />
        {summary.isPending ? (
          <Loading />
        ) : summary.isError ? (
          <ErrorAlert>Impossibile caricare il patrimonio.</ErrorAlert>
        ) : !latest || !shown ? (
          <EmptyState>Nessun mese inserito.</EmptyState>
        ) : (
          <>
            <Card>
              <section aria-label="Totale" className="mb-6">
                <p className="text-sm font-medium text-ink-2">
                  Totale {formatMonth(latest.month)} (CHF)
                </p>
                <p className="mt-1 text-4xl font-semibold tracking-tight wrap-anywhere sm:text-5xl">
                  {formatChf(latest.totalChf)}
                </p>
                {latest.deltaChf !== null && (
                  <p className={`mt-2 text-sm ${deltaColor(latest.deltaChf)}`}>
                    {formatDelta(latest.deltaChf, latest.deltaPercent)} vs{" "}
                    {shortMonth(addMonths(latest.month, -1))}
                  </p>
                )}
                <p className="mt-1 text-xs text-muted">
                  Il delta include l'effetto del cambio.
                </p>
              </section>
              <TotalChart months={months} />
            </Card>
            <section
              aria-labelledby="month-detail"
              className="flex flex-col gap-4"
            >
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <h2 id="month-detail" className="text-base font-semibold">
                  Dettaglio del mese
                </h2>
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="overview-month"
                    className="text-xs font-medium text-ink-2"
                  >
                    Mese
                  </label>
                  <select
                    id="overview-month"
                    className="input"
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
              </div>
              <Card>
                <CompositionChart month={shown} />
              </Card>
              <Card>
                <Positions month={shown.month} />
              </Card>
            </section>
            <Card>
              <ByTypeChart months={months} />
            </Card>
          </>
        )}
      </div>
    </>
  );
}
