import { type FormEvent, type ReactNode, useId, useState } from "react";
import { ApiError } from "../../api/client";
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
  TYPE_LABELS,
} from "./types";

const fieldError = (error: Error | null, field: string) =>
  error instanceof ApiError
    ? error.errors.find((e) => e.field === field)?.message
    : undefined;

/** The message for an error that no field shows. */
function formError(error: Error | null) {
  if (!error) return null;
  if (error instanceof ApiError && error.errors.length > 0)
    return "Correggi i campi evidenziati.";
  return error instanceof ApiError && error.status < 500
    ? error.detail
    : "Operazione non riuscita. Riprova.";
}

type FormProps = {
  label: string;
  initial: PositionInput;
  locked?: boolean;
  submitText: string;
  error: Error | null;
  pending: boolean;
  onSubmit: (input: PositionInput) => void;
  onCancel?: () => void;
};

function PositionForm(props: FormProps) {
  const { label, initial, locked, error } = props;
  const id = useId();
  const [input, setInput] = useState(initial);
  const currencies = useCurrencies().data?.currencies ?? [];
  const options = currencies.includes(input.currency)
    ? currencies
    : [input.currency, ...currencies];

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    props.onSubmit(input);
  }

  function field(
    name: keyof PositionInput,
    text: string,
    control: (attrs: {
      id: string;
      "aria-invalid"?: true;
      "aria-describedby"?: string;
    }) => ReactNode,
  ) {
    const message = fieldError(error, name);
    const controlId = `${id}-${name}`;
    return (
      <div className="field">
        <label htmlFor={controlId}>{text}</label>
        {control({
          id: controlId,
          "aria-invalid": message ? true : undefined,
          "aria-describedby": message ? `${controlId}-error` : undefined,
        })}
        {message && (
          <p id={`${controlId}-error`} className="error">
            {message}
          </p>
        )}
      </div>
    );
  }

  const message = formError(error);
  return (
    <form aria-label={label} className="position-form" onSubmit={onSubmit}>
      {field("name", "Nome", (attrs) => (
        <input
          {...attrs}
          maxLength={100}
          value={input.name}
          onChange={(e) => setInput({ ...input, name: e.target.value })}
        />
      ))}
      {field("type", "Tipo", (attrs) => (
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
      ))}
      {field("currency", "Valuta", (attrs) => (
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
      ))}
      {locked && (
        <p className="hint">
          Tipo e valuta non si cambiano dopo il primo valore inserito.
        </p>
      )}
      {message && (
        <p role="alert" className="error">
          {message}
        </p>
      )}
      <div className="actions">
        <button type="submit" disabled={props.pending}>
          {props.submitText}
        </button>
        {props.onCancel && (
          <button type="button" onClick={props.onCancel}>
            Annulla
          </button>
        )}
      </div>
    </form>
  );
}

const EMPTY: PositionInput = { name: "", type: "CONTO", currency: "CHF" };

function NewPosition() {
  const create = useCreatePosition();
  const [key, setKey] = useState(0); // a new key empties the form after a save
  return (
    <section aria-labelledby="new-position">
      <h2 id="new-position">Nuova posizione</h2>
      <PositionForm
        key={key}
        label="Nuova posizione"
        initial={EMPTY}
        submitText="Aggiungi"
        error={create.error}
        pending={create.isPending}
        onSubmit={(input) =>
          create.mutate(input, { onSuccess: () => setKey(key + 1) })
        }
      />
    </section>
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
  const [editing, setEditing] = useState<string | null>(null);
  const actionError = formError(archive.error ?? remove.error);

  function onDelete(position: Position) {
    if (window.confirm(`Eliminare la posizione ${position.name}?`))
      remove.mutate(position.id);
  }

  return (
    <>
      <h1>Posizioni</h1>
      {actionError && (
        <p role="alert" className="error">
          {actionError}
        </p>
      )}
      {positions.isPending ? (
        <p>Caricamento…</p>
      ) : positions.isError ? (
        <p role="alert" className="error">
          Impossibile caricare le posizioni.
        </p>
      ) : positions.data.length === 0 ? (
        <p>Nessuna posizione.</p>
      ) : (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th scope="col">Nome</th>
                <th scope="col">Tipo</th>
                <th scope="col">Valuta</th>
                <th scope="col">Stato</th>
                <th scope="col">Azioni</th>
              </tr>
            </thead>
            <tbody>
              {positions.data.map((position) =>
                editing === position.id ? (
                  <tr key={position.id}>
                    <td colSpan={5}>
                      <EditPosition
                        position={position}
                        onDone={() => setEditing(null)}
                      />
                    </td>
                  </tr>
                ) : (
                  <tr key={position.id}>
                    <td>{position.name}</td>
                    <td>{TYPE_LABELS[position.type]}</td>
                    <td>{position.currency}</td>
                    <td>{position.archived ? "Archiviata" : "Attiva"}</td>
                    <td>
                      <div className="actions">
                        <button
                          type="button"
                          aria-label={`Modifica ${position.name}`}
                          onClick={() => setEditing(position.id)}
                        >
                          Modifica
                        </button>
                        <button
                          type="button"
                          aria-label={`${position.archived ? "Ripristina" : "Archivia"} ${position.name}`}
                          disabled={archive.isPending}
                          onClick={() =>
                            archive.mutate({
                              ...position,
                              archived: !position.archived,
                            })
                          }
                        >
                          {position.archived ? "Ripristina" : "Archivia"}
                        </button>
                        <button
                          type="button"
                          aria-label={`Elimina ${position.name}`}
                          disabled={remove.isPending}
                          onClick={() => onDelete(position)}
                        >
                          Elimina
                        </button>
                      </div>
                    </td>
                  </tr>
                ),
              )}
            </tbody>
          </table>
        </div>
      )}
      <NewPosition />
    </>
  );
}
