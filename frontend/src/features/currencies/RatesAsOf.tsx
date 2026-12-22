import { formatDate, today } from "../../format";
import { useCurrencies } from "./useCurrencies";

const DAY = 24 * 60 * 60 * 1000;

/** The date of the newest ECB rate, with a warning when it is missing or over a week old. */
export function RatesAsOf() {
  const { data } = useCurrencies();
  if (!data) return null;
  const { ratesAsOf } = data;
  const stale =
    ratesAsOf === null || Date.parse(today()) - Date.parse(ratesAsOf) > 7 * DAY;
  const text =
    ratesAsOf === null
      ? "Cambi BCE non ancora scaricati"
      : `Cambi BCE al ${formatDate(ratesAsOf)}${stale ? ", non aggiornati" : ""}`;
  return (
    <p
      className={
        stale
          ? "rounded-lg bg-warn-soft px-3 py-2 text-sm text-warn-ink"
          : "text-xs text-muted"
      }
    >
      {stale && (
        <>
          <span aria-hidden="true">⚠ </span>
          <strong>Attenzione: </strong>
        </>
      )}
      {text}
    </p>
  );
}
