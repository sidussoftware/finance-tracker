/** Numbers and dates in it-CH (standard 11). Amounts arrive from the API as decimal strings. */

const ZONE = "Europe/Zurich";

// ICU versions differ on the Swiss grouping mark and the minus sign: settle on ’ and −.
const tidy = (text: string) => text.replace(/'/g, "’").replace(/-/g, "\u2212");

function number(amount: string, options: Intl.NumberFormatOptions) {
  // shortcut: Number() keeps ~15 significant digits, plenty for display of up to 15.4 amounts.
  return tidy(
    new Intl.NumberFormat("it-CH", {
      useGrouping: "always",
      ...options,
    }).format(Number(amount)),
  );
}

export const formatChf = (amount: string) =>
  number(amount, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const formatNumber = (amount: string, maxDecimals: number) =>
  number(amount, { maximumFractionDigits: maxDecimals });

export const formatSignedChf = (amount: string) =>
  number(amount, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
    signDisplay: "exceptZero",
  });

/** A transaction's amount, which is stored without a sign: "−45.90" for an expense. */
export const formatSignedAmount = (
  amount: string,
  type: "EXPENSE" | "INCOME",
) =>
  (type === "EXPENSE" ? "\u2212" : "+") +
  number(amount, { minimumFractionDigits: 2, maximumFractionDigits: 4 });

export const formatPercent = (percent: string) =>
  number(percent, { maximumFractionDigits: 1, signDisplay: "exceptZero" }) +
  "%";

const utc = (isoDate: string) => new Date(`${isoDate}T00:00:00Z`);

export const formatDate = (isoDate: string) =>
  new Intl.DateTimeFormat("it-CH", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "UTC",
  }).format(utc(isoDate));

export function formatMonth(month: string) {
  const text = new Intl.DateTimeFormat("it-CH", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(utc(`${month}-01`));
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** "ott." — every Italian short month name is a truncation, so it takes a dot. */
export const shortMonth = (month: string) =>
  new Intl.DateTimeFormat("it-CH", { month: "short", timeZone: "UTC" })
    .format(utc(`${month}-01`))
    .replace(/\.?$/, ".");

/** Today in Zurich as YYYY-MM-DD. */
export const today = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: ZONE }).format(new Date());

export const currentMonth = () => today().slice(0, 7);

/** A decimal typed by a person, as the API wants it: "12’400,50" → "12400.50"; "" → null. */
export function parseDecimal(text: string): string | null | "invalid" {
  const plain = text.replace(/[’'\s]/g, "").replace(",", ".");
  if (plain === "") return null;
  return /^-?\d+(\.\d+)?$/.test(plain) ? plain : "invalid";
}

/** "2026-01" + (−1) → "2025-12". */
export function addMonths(month: string, months: number) {
  const [year, m] = month.split("-").map(Number);
  const index = year * 12 + (m - 1) + months;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`;
}

/** "+350.00 (+2.9%)"; "—" when there is nothing to compare with. */
export function formatDelta(amount: string | null, percent: string | null) {
  if (amount === null) return "—";
  return percent === null
    ? formatSignedChf(amount)
    : `${formatSignedChf(amount)} (${formatPercent(percent)})`;
}
