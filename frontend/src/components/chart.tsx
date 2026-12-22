import type { ReactElement } from "react";
import { ResponsiveContainer } from "recharts";

const HEIGHT = 280;

/** The frame of a chart. Hidden from screen readers, which get the table with the same data. */
export function Chart({
  height = HEIGHT,
  children,
}: {
  height?: number;
  children: ReactElement;
}) {
  return (
    <div aria-hidden="true">
      <ResponsiveContainer
        width="100%"
        height={height}
        initialDimension={{ width: 600, height }}
      >
        {children}
      </ResponsiveContainer>
    </div>
  );
}
