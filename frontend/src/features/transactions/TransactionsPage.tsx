import { useIsMutating } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { formError } from "../../api/errors";
import { Field } from "../../components/Field";
import { PeriodFields } from "../../components/PeriodFields";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorAlert,
  Loading,
  Modal,
  PageHeader,
} from "../../components/ui";
import {
  focusAfterDelete,
  focusTitle,
  useFocusBack,
} from "../../components/useFocusBack";
import { formatChf, formatDate, formatSignedAmount } from "../../format";
import { RatesAsOf } from "../currencies/RatesAsOf";
import {
  isInverted,
  useCategories,
  useDeleteTransaction,
  useTags,
  useTransactions,
} from "./api";
import { TransactionForm } from "./TransactionForm";
import {
  type Transaction,
  type TransactionFilter,
  TRANSACTION_TYPE_LABELS,
  TRANSACTION_TYPE_PLURALS,
  TRANSACTION_TYPES,
} from "./types";

/** The filters that are set; what the URL can't mean is left out. */
function readFilter(params: URLSearchParams): TransactionFilter {
  const filter = Object.fromEntries(
    ["from", "to", "type", "categoryId", "tagId"]
      .map((name) => [name, params.get(name)])
      .filter(([, value]) => value),
  ) as TransactionFilter;
  if (filter.type && !TRANSACTION_TYPES.includes(filter.type))
    delete filter.type;
  return filter;
}

/** Far beyond any real page; the server refuses the numbers it can't count to. */
const MAX_PAGE = 1_000_000;

function readPage(params: URLSearchParams) {
  const page = Number(params.get("page"));
  return Number.isInteger(page) && page > 0 && page <= MAX_PAGE ? page : 0;
}

const amountText = (t: Transaction) =>
  `${formatSignedAmount(t.amount, t.type)} ${t.currency}`;

const describe = (t: Transaction) =>
  `il movimento del ${formatDate(t.bookingDate)} (${t.category.name}, ${amountText(t)})`;

function Filters({
  filter,
  onChange,
}: {
  filter: TransactionFilter;
  onChange: (filter: TransactionFilter) => void;
}) {
  const categories = useCategories().data ?? [];
  const tags = useTags().data ?? [];
  const set = (change: Partial<Record<keyof TransactionFilter, string>>) =>
    onChange({ ...filter, ...change } as TransactionFilter);
  return (
    <Card>
      <search
        aria-label="Filtri"
        className="grid grid-cols-2 items-end gap-3 lg:grid-cols-5"
      >
        <PeriodFields
          from={filter.from ?? ""}
          to={filter.to ?? ""}
          onChange={set}
        />
        <Field label="Tipo">
          {(attrs) => (
            <select
              {...attrs}
              value={filter.type ?? ""}
              onChange={(e) => set({ type: e.target.value, categoryId: "" })}
            >
              <option value="">Tutti</option>
              {TRANSACTION_TYPES.map((type) => (
                <option key={type} value={type}>
                  {TRANSACTION_TYPE_PLURALS[type]}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Categoria">
          {(attrs) => (
            <select
              {...attrs}
              value={filter.categoryId ?? ""}
              onChange={(e) => set({ categoryId: e.target.value })}
            >
              <option value="">Tutte</option>
              {TRANSACTION_TYPES.filter(
                (type) => !filter.type || type === filter.type,
              ).map((type) => (
                <optgroup key={type} label={TRANSACTION_TYPE_PLURALS[type]}>
                  {categories
                    .filter((category) => category.type === type)
                    .map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.name}
                      </option>
                    ))}
                </optgroup>
              ))}
            </select>
          )}
        </Field>
        <Field label="Etichetta">
          {(attrs) => (
            <select
              {...attrs}
              value={filter.tagId ?? ""}
              onChange={(e) => set({ tagId: e.target.value })}
            >
              <option value="">Tutte</option>
              {tags.map((tag) => (
                <option key={tag.id} value={tag.id}>
                  {tag.name}
                </option>
              ))}
            </select>
          )}
        </Field>
      </search>
      {Object.keys(filter).length > 0 && (
        <div className="mt-3 flex justify-end">
          <Button
            onClick={() => {
              onChange({});
              focusTitle();
            }}
          >
            Togli i filtri
          </Button>
        </div>
      )}
    </Card>
  );
}

function Row({
  transaction: t,
  deleting,
  onEdit,
  onDelete,
}: {
  transaction: Transaction;
  deleting: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
      <div className="min-w-0 grow basis-28">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 font-medium">
          <span className="wrap-anywhere">{t.category.name}</span>
          {t.tags.map((tag) => (
            <Badge key={tag.id}>{tag.name}</Badge>
          ))}
        </p>
        <p className="text-xs text-muted">
          {formatDate(t.bookingDate)} · {TRANSACTION_TYPE_LABELS[t.type]}
        </p>
        {t.note && (
          <p className="mt-0.5 text-sm wrap-anywhere text-ink-2">{t.note}</p>
        )}
      </div>
      <div className="ml-auto text-right tabular-nums">
        <p
          className={`font-medium ${t.type === "INCOME" ? "text-good" : "text-ink"}`}
        >
          {amountText(t)}
        </p>
        {t.currency !== "CHF" && (
          <p className="text-xs text-muted">{formatChf(t.amountChf)} CHF</p>
        )}
      </div>
      <div className="ml-auto flex gap-2">
        <Button
          id={`edit-${t.id}`}
          aria-label={`Modifica ${describe(t)}`}
          onClick={onEdit}
        >
          Modifica
        </Button>
        <Button
          variant="danger"
          aria-label={`Elimina ${describe(t)}`}
          disabled={deleting}
          onClick={onDelete}
        >
          Elimina
        </Button>
      </div>
    </li>
  );
}

export function TransactionsPage() {
  const [params, setParams] = useSearchParams();
  const filter = readFilter(params);
  const page = readPage(params);
  const list = useTransactions(filter, page);
  const remove = useDeleteTransaction();
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Transaction | null>(null);
  const saving = useIsMutating() > 0;
  const actionError = formError(remove.error);
  const content = list.data?.content ?? [];
  const totalPages = list.data?.page.totalPages ?? 0;
  useFocusBack(editing?.id ?? null);

  const goTo = (next: TransactionFilter, nextPage: number, replace: boolean) =>
    setParams(
      Object.entries({
        ...next,
        page: nextPage > 0 ? String(nextPage) : "",
      }).filter((entry) => entry[1]),
      { replace },
    );

  // An empty page can be the one before, or an old answer: wait for the one being asked.
  const asking = content.length === 0 && list.isFetching;
  // The last transaction of the last page was deleted: show the page that is now the last.
  const gone = list.isSuccess && !asking && page > 0 && content.length === 0;
  useEffect(() => {
    if (gone) goTo(filter, Math.max(0, totalPages - 1), true);
  });

  function onDelete(t: Transaction) {
    if (window.confirm(`Eliminare ${describe(t)}?`))
      remove.mutate(t.id, focusAfterDelete(t.id));
  }

  return (
    <>
      <PageHeader
        title="Movimenti"
        actions={
          <Button variant="primary" onClick={() => setCreating(true)}>
            <Plus className="size-4" aria-hidden />
            Nuovo movimento
          </Button>
        }
      />
      <div className="flex flex-col gap-4">
        <Filters filter={filter} onChange={(next) => goTo(next, 0, true)} />
        {actionError && <ErrorAlert>{actionError}</ErrorAlert>}
        {isInverted(filter) ? (
          <ErrorAlert>Intervallo non valido.</ErrorAlert>
        ) : list.isError ? (
          <ErrorAlert>Impossibile caricare i movimenti.</ErrorAlert>
        ) : list.isPending || asking || gone ? (
          <Loading />
        ) : content.length === 0 ? (
          <EmptyState>
            {Object.keys(filter).length > 0
              ? "Nessun movimento con questi filtri."
              : "Nessun movimento."}
          </EmptyState>
        ) : (
          <Card>
            <ul aria-label="Movimenti" className="-my-3 divide-y divide-line">
              {content.map((t) => (
                <Row
                  key={t.id}
                  transaction={t}
                  deleting={remove.isPending}
                  onEdit={() => setEditing(t)}
                  onDelete={() => onDelete(t)}
                />
              ))}
            </ul>
            {totalPages > 1 && (
              <nav
                aria-label="Pagine"
                className="mt-6 flex items-center justify-between gap-3"
              >
                <Button
                  aria-disabled={page === 0}
                  onClick={() => goTo(filter, page - 1, false)}
                >
                  Precedente
                </Button>
                <p className="text-sm text-ink-2" aria-live="polite">
                  Pagina {page + 1} di {totalPages}
                </p>
                <Button
                  aria-disabled={page >= totalPages - 1}
                  onClick={() => goTo(filter, page + 1, false)}
                >
                  Successiva
                </Button>
              </nav>
            )}
          </Card>
        )}
        <RatesAsOf />
      </div>
      <Modal
        title="Nuovo movimento"
        open={creating}
        busy={saving}
        onClose={() => setCreating(false)}
      >
        <TransactionForm onDone={() => setCreating(false)} />
      </Modal>
      <Modal
        title="Modifica movimento"
        open={!!editing}
        busy={saving}
        onClose={() => setEditing(null)}
      >
        {editing && (
          <TransactionForm initial={editing} onDone={() => setEditing(null)} />
        )}
      </Modal>
    </>
  );
}
