import type { ReactNode } from "react";

/** A table that scrolls sideways on narrow screens, named after its caption. */
export function TableScroll({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <section
      className="overflow-x-auto"
      aria-label={label}
      // Focusable so the keyboard can scroll it: the tables inside have no controls (axe scrollable-region-focusable).
      // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
      tabIndex={0}
    >
      {children}
    </section>
  );
}
