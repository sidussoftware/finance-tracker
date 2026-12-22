import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatChf, formatNumber } from "../format";
import { Chart } from "./chart";
import { amountTick, axisProps, GRID, INK, tooltipProps } from "./chartStyle";
import { TableScroll } from "./TableScroll";

const shorten = (label: string) =>
  label.length > 28 ? `${label.slice(0, 27)}…` : label;

/** The parts of a total in CHF: one bar each with its share, and the same data in a table. */
export function ShareChart({
  title,
  header,
  rows,
  totalChf,
  color,
  showTotal = false,
}: {
  title: string;
  header: string;
  rows: { label: string; totalChf: string }[];
  totalChf: string;
  color: string;
  showTotal?: boolean;
}) {
  const total = Number(totalChf);
  const data = rows.map((row) => ({
    ...row,
    chf: Number(row.totalChf),
    share:
      total > 0
        ? `${formatNumber(String((Number(row.totalChf) / total) * 100), 1)}%`
        : "—",
  }));
  return (
    <figure>
      <figcaption className="mb-3 text-sm font-semibold">{title}</figcaption>
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Chart height={data.length * 36 + 40}>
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
              interval={0}
              tickFormatter={shorten}
              {...axisProps}
            />
            <Tooltip
              {...tooltipProps}
              cursor={{ fill: GRID, fillOpacity: 0.5, stroke: "none" }}
            />
            <Bar
              dataKey="chf"
              name="CHF"
              fill={color}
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
        </Chart>
        <TableScroll label={title}>
          <table className="data-table">
            <caption className="sr-only">{title}</caption>
            <thead>
              <tr>
                <th scope="col">{header}</th>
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
            {showTotal && (
              <tfoot>
                <tr>
                  <th scope="row">Totale</th>
                  <td className="number">{formatChf(totalChf)}</td>
                  <td className="number">100%</td>
                </tr>
              </tfoot>
            )}
          </table>
        </TableScroll>
      </div>
    </figure>
  );
}
