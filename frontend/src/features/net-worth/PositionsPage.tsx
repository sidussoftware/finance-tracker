import { useIsMutating } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { type FormEvent, useState } from "react";
import { fieldError, formError } from "../../api/errors";
import { Field } from "../../components/Field";
import { useFocusBack } from "../../components/useFocusBack";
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
import { useCurrencies } from "../currencies/useCurrencies";
import {
  useCreatePosition,
  useDeletePosition,
  usePositions,
  useUpdatePosition,
} from "./api";
import {
  POSITION_TYPES,
  type Position,
  type PositionInput,
  TYPE_COLORS,
  TYPE_LABELS,
} from "./types";

type FormProps = {
  label: string;
  initial: PositionInput;
  locked?: boolean;
  submitText: string;
  error: Error | null;
  pending: boolean;
  onSubmit: (input: PositionInput) => void;
  onCancel: () => void;
};

function PositionForm(props: FormProps) {
  const { label, initial, locked, error } = props;
  const [input, setInput] = useState(initial);
  const currencies = useCurrencies().data?.currencies ?? [];
  const options = currencies.includes(input.currency)
    ? currencies
    : [input.currency, ...currencies];

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    props.onSubmit(input);
  }

  const message = formError(error);
  return (
    <form
      aria-label={label}
      className="flex flex-col gap-4"
      onSubmit={onSubmit}
    >
      <Field label="Nome" error={fieldError(error, "name")}>
        {(attrs) => (
          <input
            {...attrs}
            maxLength={100}
            value={input.name}
            onChange={(e) => setInput({ ...input, name: e.target.value })}
          />
        )}
      </Field>
      <Field label="Tipo" error={fieldError(error, "type")}>
        {(attrs) => (
          <select
            {...attrs}
            disabled={locked}
            value={input.type}
            onChange={(e) =>
              setInput({
                ...input,
                type: e.target.value as PositionInput["type"],
              })
            }
          >
            {POSITION_TYPES.map((type) => (
              <option key={type} value={type}>
                {TYPE_LABELS[type]}
              </option>
            ))}
          </select>
        )}
      </Field>
      <Field label="Valuta" error={fieldError(error, "currency")}>
        {(attrs) => (
          <select
            {...attrs}
            disabled={locked}
            value={input.currency}
            onChange={(e) => setInput({ ...input, currency: e.target.value })}
          >
            {options.map((currency) => (
              <option key={currency}>{currency}</option>
            ))}
          </select>
        )}
      </Field>
      {locked && (
        <p className="text-xs text-muted">
          Tipo e valuta non si cambiano dopo il primo valore inserito.
        </p>
      )}
      {message && <ErrorAlert>{message}</ErrorAlert>}
      <div className="flex justify-end gap-2">
        <Button onClick={props.onCancel} disabled={props.pending}>
          Annulla
        </Button>
        <Button type="submit" variant="primary" disabled={props.pending}>
          {props.submitText}
        </Button>
      </div>
    </form>
  );
}

const EMPTY: PositionInput = { name: "", type: "CONTO", currency: "CHF" };

function NewPosition({ onDone }: { onDone: () => void }) {
  const create = useCreatePosition();
  return (
    <PositionForm
      label="Nuova posizione"
      initial={EMPTY}
      submitText="Aggiungi"
      error={create.error}
      pending={create.isPending}
      onSubmit={(input) => create.mutate(input, { onSuccess: onDone })}
      onCancel={onDone}
    />
  );
}

function EditPosition({
  position,
  onDone,
}: {
  position: Position;
  onDone: () => void;
}) {
  const update = useUpdatePosition();
  return (
    <PositionForm
      label={`Modifica ${position.name}`}
      initial={position}
      locked={position.hasValues}
      submitText="Salva"
      error={update.error}
      pending={update.isPending}
      onSubmit={(input) =>
        update.mutate(
          {
            ...input,
            id: position.id,
            archived: position.archived,
            version: position.version,
          },
          { onSuccess: onDone },
        )
      }
      onCancel={onDone}
    />
  );
}

export function PositionsPage() {
  const positions = usePositions();
  const archive = useUpdatePosition();
  const remove = useDeletePosition();
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const editing = positions.data?.find((p) => p.id === editingId);
  const actionError = formError(archive.error ?? remove.error);
  const saving = useIsMutating() > 0;

  useFocusBack(editingId);

  function onDelete(position: Position) {
    if (window.confirm(`Eliminare la posizione ${position.name}?`))
      remove.mutate(position.id);
  }

  function row(position: Position) {
    return (
      <li
        key={position.id}
        className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2.5"
      >
        <div className="min-w-0">
          <p className="font-medium wrap-anywhere">{position.name}</p>
          <p className="flex items-center gap-2 text-xs text-muted">
            {position.currency}
            {position.archived && <Badge>Archiviata</Badge>}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            id={`edit-${position.id}`}
            aria-label={`Modifica ${position.name}`}
            onClick={() => setEditingId(position.id)}
          >
            Modifica
          </Button>
          <Button
            aria-label={`${position.archived ? "Ripristina" : "Archivia"} ${position.name}`}
            disabled={archive.isPending}
            onClick={() =>
              archive.mutate({ ...position, archived: !position.archived })
            }
          >
            {position.archived ? "Ripristina" : "Archivia"}
          </Button>
          <Button
            variant="danger"
            aria-label={`Elimina ${position.name}`}
            disabled={remove.isPending}
            onClick={() => onDelete(position)}
          >
            Elimina
          </Button>
        </div>
      </li>
    );
  }

  return (
    <>
      <PageHeader
        title="Posizioni"
        actions={
          <Button variant="primary" onClick={() => setCreating(true)}>
            <Plus className="size-4" aria-hidden />
            Nuova posizione
          </Button>
        }
      />
      <div className="flex flex-col gap-4">
        {actionError && <ErrorAlert>{actionError}</ErrorAlert>}
        {positions.isPending ? (
          <Loading />
        ) : positions.isError ? (
          <ErrorAlert>Impossibile caricare le posizioni.</ErrorAlert>
        ) : positions.data.length === 0 ? (
          <EmptyState>Nessuna posizione.</EmptyState>
        ) : (
          POSITION_TYPES.map((type) => {
            const ofType = positions.data.filter((p) => p.type === type);
            if (ofType.length === 0) return null;
            return (
              <Card
                key={type}
                title={
                  <span className="flex items-center gap-2">
                    <span
                      className="size-2.5 rounded-full"
                      style={{ background: TYPE_COLORS[type] }}
                      aria-hidden
                    />
                    {TYPE_LABELS[type]}
                  </span>
                }
              >
                <ul className="divide-y divide-line">{ofType.map(row)}</ul>
              </Card>
            );
          })
        )}
      </div>
      <Modal
        title="Nuova posizione"
        open={creating}
        busy={saving}
        onClose={() => setCreating(false)}
      >
        <NewPosition onDone={() => setCreating(false)} />
      </Modal>
      <Modal
        title={`Modifica ${editing?.name}`}
        open={!!editing}
        busy={saving}
        onClose={() => setEditingId(null)}
      >
        {editing && (
          <EditPosition position={editing} onDone={() => setEditingId(null)} />
        )}
      </Modal>
    </>
  );
}
