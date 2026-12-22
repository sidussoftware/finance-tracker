import { type FormEvent, useState } from "react";
import { fieldError, formError } from "../../api/errors";
import { Field } from "../../components/Field";
import { Button, ErrorAlert } from "../../components/ui";
import { parseDecimal, today } from "../../format";
import { useCurrencyOptions } from "../currencies/useCurrencies";
import { useCategories, useSaveTransaction, useTags } from "./api";
import { TagInput } from "./TagInput";
import {
  type Transaction,
  TRANSACTION_TYPE_LABELS,
  TRANSACTION_TYPES,
} from "./types";
import { withTag } from "./withTag";

export function TransactionForm({
  initial,
  onDone,
}: {
  initial?: Transaction;
  onDone: () => void;
}) {
  const save = useSaveTransaction();
  const categories = useCategories();
  const tags = useTags();
  const [input, setInput] = useState({
    type: initial?.type ?? "EXPENSE",
    amount: initial?.amount ?? "",
    currency: initial?.currency ?? "CHF",
    bookingDate: initial?.bookingDate ?? today(),
    categoryId: initial?.category.id ?? "",
    tags: initial?.tags.map((tag) => tag.name) ?? [],
    note: initial?.note ?? "",
  });
  const [tagText, setTagText] = useState("");
  const [invalidAmount, setInvalidAmount] = useState(false);
  const currencies = useCurrencyOptions(initial?.currency ?? "CHF");
  // Until the categories arrive, an edit still shows its own.
  const known =
    categories.data ??
    (initial ? [{ ...initial.category, type: initial.type }] : []);
  const set = (change: Partial<typeof input>) =>
    setInput({ ...input, ...change });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const amount = parseDecimal(input.amount);
    setInvalidAmount(amount === "invalid");
    if (amount === "invalid") return;
    const chosen = withTag(input.tags, tagText);
    set({ tags: chosen });
    setTagText("");
    save.mutate(
      {
        id: initial?.id,
        version: initial?.version,
        bookingDate: input.bookingDate || null,
        amount,
        currency: input.currency,
        categoryId: input.categoryId || null,
        tags: chosen,
        note: input.note.trim() || null,
      },
      { onSuccess: onDone },
    );
  }

  const message = formError(save.error);
  return (
    <form
      aria-label={initial ? "Modifica movimento" : "Nuovo movimento"}
      className="flex flex-col gap-4"
      onSubmit={onSubmit}
    >
      <fieldset className="flex flex-col gap-1">
        <legend className="mb-1 text-xs font-medium text-ink-2">Tipo</legend>
        <div className="flex gap-5">
          {TRANSACTION_TYPES.map((type) => (
            <label key={type} className="flex items-center gap-2 py-1 text-sm">
              <input
                type="radio"
                name="type"
                className="size-4 accent-accent"
                checked={input.type === type}
                onChange={() => set({ type, categoryId: "" })}
              />
              {TRANSACTION_TYPE_LABELS[type]}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid grid-cols-[minmax(0,1fr)_7rem] gap-3">
        <Field
          label="Importo"
          error={
            invalidAmount
              ? "Importo non valido."
              : fieldError(save.error, "amount")
          }
        >
          {(attrs) => (
            <input
              {...attrs}
              inputMode="decimal"
              autoComplete="off"
              value={input.amount}
              onChange={(e) => set({ amount: e.target.value })}
            />
          )}
        </Field>
        <Field label="Valuta" error={fieldError(save.error, "currency")}>
          {(attrs) => (
            <select
              {...attrs}
              value={input.currency}
              onChange={(e) => set({ currency: e.target.value })}
            >
              {currencies.map((currency) => (
                <option key={currency}>{currency}</option>
              ))}
            </select>
          )}
        </Field>
      </div>
      <Field label="Data" error={fieldError(save.error, "bookingDate")}>
        {(attrs) => (
          <input
            {...attrs}
            type="date"
            min="1999-01-01"
            max={today()}
            value={input.bookingDate}
            onChange={(e) => set({ bookingDate: e.target.value })}
          />
        )}
      </Field>
      <Field
        label="Categoria"
        error={
          categories.isError
            ? "Impossibile caricare le categorie."
            : fieldError(save.error, "categoryId")
        }
      >
        {(attrs) => (
          <select
            {...attrs}
            value={input.categoryId}
            onChange={(e) => set({ categoryId: e.target.value })}
          >
            <option value="">Scegli…</option>
            {known
              .filter((category) => category.type === input.type)
              .map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
          </select>
        )}
      </Field>
      <Field label="Etichette" error={fieldError(save.error, "tags")}>
        {(attrs) => (
          <TagInput
            attrs={attrs}
            value={input.tags}
            onChange={(chosen) => set({ tags: chosen })}
            text={tagText}
            onTextChange={setTagText}
            suggestions={tags.data?.map((tag) => tag.name) ?? []}
          />
        )}
      </Field>
      <Field label="Nota" error={fieldError(save.error, "note")}>
        {(attrs) => (
          <textarea
            {...attrs}
            rows={2}
            maxLength={500}
            value={input.note}
            onChange={(e) => set({ note: e.target.value })}
          />
        )}
      </Field>
      {message && <ErrorAlert>{message}</ErrorAlert>}
      <div className="flex justify-end gap-2">
        <Button onClick={onDone} disabled={save.isPending}>
          Annulla
        </Button>
        <Button type="submit" variant="primary" disabled={save.isPending}>
          Salva
        </Button>
      </div>
    </form>
  );
}
