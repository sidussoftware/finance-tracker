import { Chart } from "../../components/chart";
import {
  activeDot,
  amountTick,
  AXIS,
  axisProps,
  GRID,
  INK,
  monthTick,
  tooltipProps,
} from "../../components/chartStyle";
import { ShareChart } from "../../components/ShareChart";
import { TableScroll } from "../../components/TableScroll";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  Tooltip,
  usePlotArea,
  useYAxisScale,
  XAxis,
  YAxis,
} from "recharts";
import { formatChf, formatDelta, formatMonth } from "../../format";
import {
  POSITION_TYPES,
  type PositionType,
  type SummaryMonth,
  TYPE_COLORS,
  TYPE_LABELS,
} from "./types";

export function TotalChart({ months }: { months: SummaryMonth[] }) {
  const data = months.map((m) => ({
    month: m.month,
    total: Number(m.totalChf),
  }));
  return (
    <figure>
      <figcaption className="mb-3 text-sm font-semibold">
        Totale nel tempo (CHF)
      </figcaption>
      <Chart>
        <AreaChart
          accessibilityLayer={false}
          data={data}
          margin={{ top: 8, right: 16, bottom: 0, left: 8 }}
        >
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis dataKey="month" tickFormatter={monthTick} {...axisProps} />
          <YAxis
            tickFormatter={amountTick}
            width={72}
            domain={["auto", "auto"]}
            {...axisProps}
          />
          <Tooltip
            {...tooltipProps}
            cursor={{ stroke: AXIS }}
            labelFormatter={(m) => formatMonth(String(m))}
          />
          <Area
            type="monotone"
            dataKey="total"
            name="Totale"
            stroke={TYPE_COLORS.CONTO}
            strokeWidth={2}
            fill={TYPE_COLORS.CONTO}
            fillOpacity={0.1}
            dot={{
              r: 4,
              strokeWidth: 2,
              stroke: "var(--surface)",
              fill: TYPE_COLORS.CONTO,
              fillOpacity: 1,
            }}
            activeDot={activeDot}
            isAnimationActive={false}
          />
        </AreaChart>
      </Chart>
      <details className="mt-3 text-sm">
        <summary className="w-fit cursor-pointer py-1 text-accent">
          Tabella
        </summary>
        <TableScroll label="Totale nel tempo">
          <table className="data-table">
            <caption className="sr-only">Totale nel tempo</caption>
            <thead>
              <tr>
                <th scope="col">Mese</th>
                <th scope="col" className="number">
                  Totale CHF
                </th>
                <th scope="col" className="number">
                  Δ
                </th>
              </tr>
            </thead>
            <tbody>
              {months.map((m) => (
                <tr key={m.month}>
                  <th scope="row">{formatMonth(m.month)}</th>
                  <td className="number">{formatChf(m.totalChf)}</td>
                  <td className="number">
                    {formatDelta(m.deltaChf, m.deltaPercent)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableScroll>
      </details>
    </figure>
  );
}

export function CompositionChart({ month }: { month: SummaryMonth }) {
  return (
    <ShareChart
      title={`Composizione per tipo, ${formatMonth(month.month)}`}
      header="Tipo"
      rows={month.byType.map((t) => ({
        label: TYPE_LABELS[t.type],
        totalChf: t.totalChf,
      }))}
      totalChf={month.totalChf}
      color={TYPE_COLORS.CONTO}
    />
  );
}

const MIN_LABEL_BAND = 16; // px: a thinner band leaves its name to the legend and tooltip

/** Names each stacked band at its right end, mid-band, so identity is not colour alone. */
function EndLabels({
  types,
  last,
}: {
  types: PositionType[];
  last: Record<string, number | string>;
}) {
  const y = useYAxisScale();
  const plot = usePlotArea();
  if (!y || !plot) return null;
  // Each band runs from the sum of the bands below it to that sum plus its own value.
  const tops = types.map((_, i) =>
    types.slice(0, i + 1).reduce((sum, t) => sum + Number(last[t] ?? 0), 0),
  );
  return (
    <g>
      {types.map((type, i) => {
        const bottom = y(i === 0 ? 0 : tops[i - 1]);
        const top = y(tops[i]);
        if (bottom === undefined || top === undefined) return null;
        if (bottom - top < MIN_LABEL_BAND) return null;
        return (
          <text
            key={type}
            className="end-label"
            x={plot.x + plot.width + 8}
            y={(bottom + top) / 2}
            dominantBaseline="middle"
            fill={INK}
            fontSize={12}
          >
            {TYPE_LABELS[type]}
          </text>
        );
      })}
    </g>
  );
}

export function ByTypeChart({ months }: { months: SummaryMonth[] }) {
  const types = POSITION_TYPES.filter((type) =>
    months.some((m) => m.byType.some((t) => t.type === type)),
  );
  const amount = (m: SummaryMonth, type: PositionType) =>
    m.byType.find((t) => t.type === type)?.totalChf ?? null;
  const data = months.map((m) => ({
    month: m.month,
    ...Object.fromEntries(
      types.map((type) => [type, Number(amount(m, type) ?? 0)]),
    ),
  }));
  return (
    <figure>
      <figcaption className="mb-3 text-sm font-semibold">
        Per tipo nel tempo (CHF)
      </figcaption>
      <Chart>
        <AreaChart
          accessibilityLayer={false}
          data={data}
          margin={{ top: 8, right: 112, bottom: 0, left: 8 }}
        >
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis dataKey="month" tickFormatter={monthTick} {...axisProps} />
          <YAxis tickFormatter={amountTick} width={72} {...axisProps} />
          <Tooltip
            {...tooltipProps}
            cursor={{ stroke: AXIS }}
            labelFormatter={(m) => formatMonth(String(m))}
          />
          <Legend
            itemSorter={null}
            wrapperStyle={{ fontSize: "0.75rem" }}
            formatter={(name: string) => (
              <span style={{ color: INK }}>{name}</span>
            )}
          />
          <EndLabels types={types} last={data.at(-1) ?? {}} />
          {types.map((type) => (
            <Area
              key={type}
              type="monotone"
              dataKey={type}
              name={TYPE_LABELS[type]}
              stackId="types"
              stroke={TYPE_COLORS[type]}
              strokeWidth={2}
              fill={TYPE_COLORS[type]}
              fillOpacity={0.25}
              activeDot={activeDot}
              isAnimationActive={false}
            />
          ))}
        </AreaChart>
      </Chart>
      <details className="mt-3 text-sm">
        <summary className="w-fit cursor-pointer py-1 text-accent">
          Tabella
        </summary>
        <TableScroll label="Per tipo nel tempo">
          <table className="data-table">
            <caption className="sr-only">Per tipo nel tempo</caption>
            <thead>
              <tr>
                <th scope="col">Mese</th>
                {types.map((type) => (
                  <th key={type} scope="col" className="number">
                    {TYPE_LABELS[type]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {months.map((m) => (
                <tr key={m.month}>
                  <th scope="row">{formatMonth(m.month)}</th>
                  {types.map((type) => {
                    const value = amount(m, type);
                    return (
                      <td key={type} className="number">
                        {value === null ? "—" : formatChf(value)}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </TableScroll>
      </details>
    </figure>
  );
}
