import type { UseQueryResult } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { type ReactNode, useState } from "react";
import { Field } from "../../components/Field";
import { ShareChart } from "../../components/ShareChart";
import { TableScroll } from "../../components/TableScroll";
import {
  Button,
  Card,
  EmptyState,
  ErrorAlert,
  Loading,
  PageHeader,
} from "../../components/ui";
import { formatChf, formatSignedChf, today } from "../../format";
import { RatesAsOf } from "../currencies/RatesAsOf";
import {
  isInverted,
  useCategoryReport,
  useMonthlyReport,
  useTagReport,
} from "./api";
import { MonthlyChart } from "./MonthlyChart";
import {
  type MonthlyReport,
  TRANSACTION_TYPE_PLURALS,
  TRANSACTION_TYPES,
  type TransactionType,
  TYPE_SERIES,
} from "./types";

const FIRST_YEAR = 1999;

type Period = { from: string; to: string };

/** A report once it is there: each one waits and fails on its own. */
function Report<T>({
  query,
  period,
  children,
}: {
  query: UseQueryResult<T>;
  period?: Period;
  children: (data: T) => ReactNode;
}) {
  if (period && isInverted(period))
    return <ErrorAlert>Intervallo non valido.</ErrorAlert>;
  if (query.isError)
    return <ErrorAlert>Impossibile caricare il report.</ErrorAlert>;
  return query.isPending ? <Loading /> : children(query.data);
}

function PeriodFields({
  period,
  onChange,
}: {
  period: Period;
  onChange: (period: Period) => void;
}) {
  return (["from", "to"] as const).map((name) => (
    <Field key={name} label={name === "from" ? "Dal" : "Al"}>
      {(attrs) => (
        <input
          {...attrs}
          type="date"
          value={period[name]}
          onChange={(e) => onChange({ ...period, [name]: e.target.value })}
        />
      )}
    </Field>
  ));
}

function Totals({ report }: { report: MonthlyReport }) {
  const totals = [
    ["Entrate", formatChf(report.incomeChf)],
    ["Uscite", formatChf(report.expenseChf)],
    ["Saldo", formatSignedChf(report.balanceChf)],
  ];
  return (
    <dl className="mb-6 flex flex-wrap gap-x-10 gap-y-3">
      {totals.map(([label, amount]) => (
        <div key={label}>
          <dt className="text-xs text-muted">
            {label} {report.year} (CHF)
          </dt>
          <dd className="text-xl font-semibold tracking-tight">{amount}</dd>
        </div>
      ))}
    </dl>
  );
}

function Monthly({
  year,
  onYear,
}: {
  year: number;
  onYear: (year: number) => void;
}) {
  const query = useMonthlyReport(year);
  return (
    <Card title="Entrate e uscite per mese">
      <div className="mb-5 flex items-center gap-2">
        <Button
          aria-label="Anno precedente"
          disabled={year <= FIRST_YEAR}
          onClick={() => onYear(year - 1)}
        >
          <ChevronLeft className="size-4" aria-hidden />
        </Button>
        <p className="w-14 text-center font-semibold" aria-live="polite">
          {year}
        </p>
        <Button
          aria-label="Anno successivo"
          disabled={year >= Number(today().slice(0, 4))}
          onClick={() => onYear(year + 1)}
        >
          <ChevronRight className="size-4" aria-hidden />
        </Button>
      </div>
      <Report query={query}>
        {(report) =>
          Number(report.incomeChf) === 0 && Number(report.expenseChf) === 0 ? (
            <EmptyState>Nessun movimento nel {report.year}.</EmptyState>
          ) : (
            <>
              <Totals report={report} />
              <MonthlyChart report={report} />
            </>
          )
        }
      </Report>
    </Card>
  );
}

function ByCategory({
  period,
  onPeriod,
}: {
  period: Period;
  onPeriod: (period: Period) => void;
}) {
  const [type, setType] = useState<TransactionType>("EXPENSE");
  const query = useCategoryReport(type, period.from, period.to);
  return (
    <Card title="Per categoria">
      <div className="mb-5 grid max-w-xl grid-cols-2 gap-3 sm:grid-cols-3">
        <PeriodFields period={period} onChange={onPeriod} />
        <Field label="Tipo">
          {(attrs) => (
            <select
              {...attrs}
              value={type}
              onChange={(e) => setType(e.target.value as TransactionType)}
            >
              {TRANSACTION_TYPES.map((option) => (
                <option key={option} value={option}>
                  {TRANSACTION_TYPE_PLURALS[option]}
                </option>
              ))}
            </select>
          )}
        </Field>
      </div>
      <Report query={query} period={period}>
        {(report) =>
          report.categories.length === 0 ? (
            <EmptyState>Nessun movimento in questo periodo.</EmptyState>
          ) : (
            <ShareChart
              title={`${TRANSACTION_TYPE_PLURALS[type]} per categoria`}
              header="Categoria"
              rows={report.categories.map((c) => ({
                label: c.name,
                totalChf: c.totalChf,
              }))}
              totalChf={report.totalChf}
              color={TYPE_SERIES[type]}
              showTotal
            />
          )
        }
      </Report>
    </Card>
  );
}

function ByTag() {
  const [period, setPeriod] = useState<Period>({ from: "", to: "" });
  const query = useTagReport(period.from, period.to);
  return (
    <Card title="Per etichetta">
      <div className="mb-5 grid max-w-sm grid-cols-2 gap-3">
        <PeriodFields period={period} onChange={setPeriod} />
      </div>
      <Report query={query} period={period}>
        {(report) =>
          report.tags.length === 0 ? (
            <EmptyState>Nessun movimento in questo periodo.</EmptyState>
          ) : (
            <>
              <TableScroll label="Etichette">
                <table className="data-table">
                  <caption className="sr-only">
                    Entrate e uscite per etichetta
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">Etichetta</th>
                      <th scope="col" className="number">
                        Entrate CHF
                      </th>
                      <th scope="col" className="number">
                        Uscite CHF
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.tags.map((tag) => (
                      <tr key={tag.id}>
                        <th scope="row">{tag.name}</th>
                        <td className="number">{formatChf(tag.incomeChf)}</td>
                        <td className="number">{formatChf(tag.expenseChf)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TableScroll>
              <p className="mt-3 text-xs text-muted">
                Un movimento con più etichette conta in ognuna: la somma non è
                il totale.
              </p>
            </>
          )
        }
      </Report>
    </Card>
  );
}

const wholeYear = (year: number): Period => ({
  from: `${year}-01-01`,
  to: `${year}-12-31`,
});

export function ReportPage() {
  const [year, setYear] = useState(() => Number(today().slice(0, 4)));
  const [period, setPeriod] = useState(() => wholeYear(year));
  return (
    <>
      <PageHeader title="Report" />
      <div className="flex flex-col gap-4">
        <RatesAsOf />
        <Monthly
          year={year}
          onYear={(next) => {
            setYear(next);
            setPeriod(wholeYear(next));
          }}
        />
        <ByCategory period={period} onPeriod={setPeriod} />
        <ByTag />
      </div>
    </>
  );
}
