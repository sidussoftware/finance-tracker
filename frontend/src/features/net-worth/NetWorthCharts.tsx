import type { ReactElement } from "react";
import { TableScroll } from "../../components/TableScroll";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  usePlotArea,
  useYAxisScale,
  XAxis,
  YAxis,
} from "recharts";
import {
  formatChf,
  formatDelta,
  formatMonth,
  formatNumber,
  shortMonth,
} from "../../format";
import {
  POSITION_TYPES,
  type PositionType,
  type SummaryMonth,
  TYPE_LABELS,
} from "./types";

/**
 * Categorical slots of the dataviz reference palette, in its validated order, fixed per type
 * (colour follows the type, never its rank). Altro is "other": a neutral gray.
 */
const TYPE_COLORS: Record<PositionType, string> = {
  CONTO: "#257de0",
  ETF: "#f47230",
  AZIONI: "#00b894",
  FONDI: "#f2a600",
  CRYPTO: "#ee7fac",
  PREVIDENZA_3A: "#008a17",
  CASSA_PENSIONE: "#6a4ce2",
  IMMOBILI: "#ec4647",
  ALTRO: "#8c8c8c",
};
const INK = "#191919";
const INK_2 = "#666666";
const GRID = "#e7e7e7";
const AXIS = "#c2c2c2";
const HEIGHT = 280;

const monthTick = (month: string) =>
  `${shortMonth(month)} ${month.slice(2, 4)}`;
const amountTick = (value: number) => formatNumber(String(value), 0);
const tooltipChf = (value: unknown) => formatChf(String(value));

const axisProps = {
  stroke: AXIS,
  tick: { fill: INK_2, fontSize: 12 },
  tickLine: false,
} as const;

function Chart({ children }: { children: ReactElement }) {
  return (
    <div className="chart" aria-hidden="true">
      <ResponsiveContainer
        width="100%"
        height={HEIGHT}
        initialDimension={{ width: 600, height: HEIGHT }}
      >
        {children}
      </ResponsiveContainer>
    </div>
  );
}

export function TotalChart({ months }: { months: SummaryMonth[] }) {
  const data = months.map((m) => ({
    month: m.month,
    total: Number(m.totalChf),
  }));
  return (
    <figure>
      <figcaption>Totale nel tempo (CHF)</figcaption>
      <Chart>
        <LineChart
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
            formatter={tooltipChf}
            labelFormatter={(m) => formatMonth(String(m))}
          />
          <Line
            type="monotone"
            dataKey="total"
            name="Totale"
            stroke={TYPE_COLORS.CONTO}
            strokeWidth={2}
            dot={{
              r: 4,
              strokeWidth: 2,
              stroke: "#fff",
              fill: TYPE_COLORS.CONTO,
            }}
            isAnimationActive={false}
          />
        </LineChart>
      </Chart>
      <details>
        <summary>Tabella</summary>
        <TableScroll label="Totale nel tempo">
          <table>
            <caption className="visually-hidden">Totale nel tempo</caption>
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
  const total = Number(month.totalChf);
  const data = month.byType.map((t) => ({
    label: TYPE_LABELS[t.type],
    chf: Number(t.totalChf),
    share:
      total > 0
        ? `${formatNumber(String((Number(t.totalChf) / total) * 100), 1)}%`
        : "—",
    totalChf: t.totalChf,
  }));
  const name = `Composizione per tipo, ${formatMonth(month.month)}`;
  return (
    <figure>
      <figcaption>{name}</figcaption>
      <div className="chart-with-table">
        <div className="chart" aria-hidden="true">
          <ResponsiveContainer
            width="100%"
            height={data.length * 36 + 40}
            initialDimension={{ width: 400, height: data.length * 36 + 40 }}
          >
            <BarChart
              accessibilityLayer={false}
              data={data}
              layout="vertical"
              margin={{ top: 0, right: 56, bottom: 0, left: 8 }}
            >
              <CartesianGrid stroke={GRID} horizontal={false} />
              <XAxis type="number" tickFormatter={amountTick} {...axisProps} />
              <YAxis
                type="category"
                dataKey="label"
                width={112}
                {...axisProps}
              />
              <Tooltip
                formatter={tooltipChf}
                cursor={{ fill: "rgba(11,11,11,0.04)" }}
              />
              <Bar
                dataKey="chf"
                name="CHF"
                fill={TYPE_COLORS.CONTO}
                barSize={20}
                radius={[0, 4, 4, 0]}
                isAnimationActive={false}
              >
                <LabelList
                  dataKey="share"
                  position="right"
                  fill={INK}
                  fontSize={12}
                />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <table>
          <caption className="visually-hidden">{name}</caption>
          <thead>
            <tr>
              <th scope="col">Tipo</th>
              <th scope="col" className="number">
                CHF
              </th>
              <th scope="col" className="number">
                Quota
              </th>
            </tr>
          </thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.label}>
                <th scope="row">{d.label}</th>
                <td className="number">{formatChf(d.totalChf)}</td>
                <td className="number">{d.share}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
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
      <figcaption>Per tipo nel tempo (CHF)</figcaption>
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
            formatter={tooltipChf}
            labelFormatter={(m) => formatMonth(String(m))}
          />
          <Legend
            itemSorter={null}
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
              isAnimationActive={false}
            />
          ))}
        </AreaChart>
      </Chart>
      <details>
        <summary>Tabella</summary>
        <TableScroll label="Per tipo nel tempo">
          <table>
            <caption className="visually-hidden">Per tipo nel tempo</caption>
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
