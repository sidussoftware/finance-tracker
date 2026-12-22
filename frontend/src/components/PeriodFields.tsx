import { Field } from "./Field";

/** Two dates, "" when not set. */
export function PeriodFields({
  from,
  to,
  onChange,
}: {
  from: string;
  to: string;
  onChange: (change: { from?: string; to?: string }) => void;
}) {
  return Object.entries({ from, to }).map(([name, value]) => (
    <Field key={name} label={name === "from" ? "Dal" : "Al"}>
      {(attrs) => (
        <input
          {...attrs}
          type="date"
          min="1999-01-01"
          // Without a maximum the browser takes years of six digits.
          max="9999-12-31"
          value={value}
          onChange={(e) => onChange({ [name]: e.target.value })}
        />
      )}
    </Field>
  ));
}
