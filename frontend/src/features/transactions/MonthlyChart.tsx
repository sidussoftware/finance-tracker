import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Chart } from "../../components/chart";
import {
  amountTick,
  AXIS,
  axisProps,
  GRID,
  INK,
  tooltipProps,
} from "../../components/chartStyle";
import { TableScroll } from "../../components/TableScroll";
import {
  formatChf,
  formatMonth,
  formatSignedChf,
  shortMonth,
} from "../../format";
import { TYPE_SERIES, type MonthlyReport } from "./types";

export function MonthlyChart({ report }: { report: MonthlyReport }) {
  const title = `Entrate e uscite ${report.year}`;
  const data = report.months.map((m) => ({
    month: m.month,
    income: Number(m.incomeChf),
    expense: Number(m.expenseChf),
    balance: Number(m.balanceChf),
  }));
  const bar = {
    radius: [4, 4, 0, 0] as [number, number, number, number],
    maxBarSize: 20,
    isAnimationActive: false,
  };
  return (
    <figure>
      <figcaption className="mb-3 text-sm font-semibold">
        {title} (CHF)
      </figcaption>
      <Chart>
        <ComposedChart
          accessibilityLayer={false}
          data={data}
          barGap={2}
          margin={{ top: 8, right: 16, bottom: 0, left: 8 }}
        >
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis dataKey="month" tickFormatter={shortMonth} {...axisProps} />
          <YAxis tickFormatter={amountTick} width={72} {...axisProps} />
          <Tooltip
            {...tooltipProps}
            cursor={{ fill: GRID, fillOpacity: 0.5, stroke: "none" }}
            labelFormatter={(m) => formatMonth(String(m))}
          />
          <Legend
            itemSorter={null}
            wrapperStyle={{ fontSize: "0.75rem" }}
            formatter={(name: string) => (
              <span style={{ color: INK }}>{name}</span>
            )}
          />
          <ReferenceLine y={0} stroke={AXIS} />
          <Bar
            dataKey="income"
            name="Entrate"
            fill={TYPE_SERIES.INCOME}
            {...bar}
          />
          <Bar
            dataKey="expense"
            name="Uscite"
            fill={TYPE_SERIES.EXPENSE}
            {...bar}
          />
          <Line
            dataKey="balance"
            name="Saldo"
            stroke={INK}
            strokeWidth={2}
            dot={{ r: 4, strokeWidth: 2, stroke: "var(--surface)", fill: INK }}
            activeDot={{ stroke: "var(--surface)" }}
            isAnimationActive={false}
          />
        </ComposedChart>
      </Chart>
      <details className="mt-3 text-sm">
        <summary className="w-fit cursor-pointer py-1 text-accent">
          Tabella
        </summary>
        <TableScroll label={title}>
          <table className="data-table">
            <caption className="sr-only">{title}</caption>
            <thead>
              <tr>
                <th scope="col">Mese</th>
                <th scope="col" className="number">
                  Entrate
                </th>
                <th scope="col" className="number">
                  Uscite
                </th>
                <th scope="col" className="number">
                  Saldo
                </th>
              </tr>
            </thead>
            <tbody>
              {report.months.map((m) => (
                <tr key={m.month}>
                  <th scope="row">{formatMonth(m.month)}</th>
                  <td className="number">{formatChf(m.incomeChf)}</td>
                  <td className="number">{formatChf(m.expenseChf)}</td>
                  <td className="number">{formatSignedChf(m.balanceChf)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">Totale</th>
                <td className="number">{formatChf(report.incomeChf)}</td>
                <td className="number">{formatChf(report.expenseChf)}</td>
                <td className="number">{formatSignedChf(report.balanceChf)}</td>
              </tr>
            </tfoot>
          </table>
        </TableScroll>
      </details>
    </figure>
  );
}
