import type { ReactNode } from "react";
import { TableScroll } from "./TableScroll";

/** The data of a chart as a table that opens under it. */
export function ChartTable({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <details className="mt-3 text-sm">
      <summary className="w-fit cursor-pointer py-1 text-accent">
        Tabella
      </summary>
      <TableScroll label={title}>
        <table className="data-table">
          <caption className="sr-only">{title}</caption>
          {children}
        </table>
      </TableScroll>
    </details>
  );
}
