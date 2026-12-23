import { useIsMutating } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { type FormEvent, useState } from "react";
import { fieldError, formError } from "../../api/errors";
import { Field } from "../../components/Field";
import { FormFooter } from "../../components/FormFooter";
import { focusAfterDelete, useFocusBack } from "../../components/useFocusBack";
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
import { useCurrencyOptions } from "../currencies/useCurrencies";
import { useDeletePosition, usePositions, useSavePosition } from "./api";
import {
  POSITION_TYPES,
  type Position,
  type PositionInput,
  TYPE_COLORS,
  TYPE_LABELS,
} from "./types";

const EMPTY: PositionInput = { name: "", type: "CONTO", currency: "CHF" };

function PositionForm({
  position,
  onDone,
}: {
  position?: Position;
  onDone: () => void;
}) {
  const save = useSavePosition();
  const [input, setInput] = useState<PositionInput>(position ?? EMPTY);
  const options = useCurrencyOptions(position?.currency ?? "CHF");
  const locked = position?.hasValues;

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const { name, type, currency } = input;
    save.mutate({ ...position, name, type, currency }, { onSuccess: onDone });
  }

  return (
    <form
      aria-label={position ? `Modifica ${position.name}` : "Nuova posizione"}
      className="flex flex-col gap-4"
      onSubmit={onSubmit}
    >
      <Field label="Nome" error={fieldError(save.error, "name")}>
        {(attrs) => (
          <input
            {...attrs}
            maxLength={100}
            value={input.name}
            onChange={(e) => setInput({ ...input, name: e.target.value })}
          />
        )}
      </Field>
      <Field label="Tipo" error={fieldError(save.error, "type")}>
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
      <Field label="Valuta" error={fieldError(save.error, "currency")}>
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
      <FormFooter
        save={save}
        submitText={position ? "Salva" : "Aggiungi"}
        onCancel={onDone}
      />
    </form>
  );
}

export function PositionsPage() {
  const positions = usePositions();
  const archive = useSavePosition();
  const remove = useDeletePosition();
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const editing = positions.data?.find((p) => p.id === editingId);
  const actionError = formError(archive.error ?? remove.error);
  const saving = useIsMutating() > 0;

  useFocusBack(editingId);

  function close() {
    setCreating(false);
    setEditingId(null);
  }

  function onDelete(position: Position) {
    if (window.confirm(`Eliminare la posizione ${position.name}?`))
      remove.mutate(position.id, focusAfterDelete(position.id));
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
        title={editing ? `Modifica ${editing.name}` : "Nuova posizione"}
        open={creating || !!editing}
        busy={saving}
        onClose={close}
      >
        <PositionForm position={editing} onDone={close} />
      </Modal>
    </>
  );
}
