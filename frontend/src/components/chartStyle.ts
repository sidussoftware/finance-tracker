import { formatChf, formatNumber, shortMonth } from "../format";

export const INK = "var(--ink)";
export const GRID = "var(--grid)";
export const AXIS = "var(--axis)";
export const monthTick = (month: string) =>
  `${shortMonth(month)} ${month.slice(2, 4)}`;
export const amountTick = (value: number) => formatNumber(String(value), 0);
const tooltipChf = (value: unknown) => formatChf(String(value));

export const axisProps = {
  stroke: AXIS,
  tick: { fill: "var(--muted)", fontSize: 12 },
  tickLine: false,
} as const;

/** Recharts' own tooltip is always white. */
export const tooltipProps = {
  formatter: tooltipChf,
  contentStyle: {
    background: "var(--surface)",
    border: "1px solid var(--line)",
    borderRadius: "0.5rem",
    fontSize: "0.75rem",
  },
  labelStyle: { color: INK, fontWeight: 600 },
  itemStyle: { color: INK },
} as const;
export const activeDot = { stroke: "var(--surface)" };
