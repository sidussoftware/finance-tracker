import { useIsMutating } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { type FormEvent, type ReactNode, useState } from "react";
import { fieldError, formError } from "../../api/errors";
import { Field } from "../../components/Field";
import { FormFooter } from "../../components/FormFooter";
import {
  Button,
  Card,
  EmptyState,
  ErrorAlert,
  Loading,
  Modal,
  PageHeader,
} from "../../components/ui";
import { focusAfterDelete, useFocusBack } from "../../components/useFocusBack";
import {
  useCategories,
  useDeleteCategory,
  useDeleteTag,
  useSaveCategory,
  useSaveTag,
  useTags,
} from "./api";
import {
  type Category,
  type Tag,
  TRANSACTION_TYPE_LABELS,
  TRANSACTION_TYPE_PLURALS,
  TRANSACTION_TYPES,
  type TransactionType,
} from "./types";

const countText = (count: number) =>
  count === 1 ? "1 movimento" : `${count} movimenti`;

function NameForm({
  label,
  isNew,
  name,
  onName,
  save,
  onSubmit,
  onCancel,
  children,
}: {
  label: string;
  isNew: boolean;
  name: string;
  onName: (name: string) => void;
  save: { error: Error | null; isPending: boolean };
  onSubmit: () => void;
  onCancel: () => void;
  children?: ReactNode;
}) {
  return (
    <form
      aria-label={label}
      className="flex flex-col gap-4"
      onSubmit={(event: FormEvent) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <Field label="Nome" error={fieldError(save.error, "name")}>
        {(attrs) => (
          <input
            {...attrs}
            maxLength={50}
            value={name}
            onChange={(e) => onName(e.target.value)}
          />
        )}
      </Field>
      {children}
      <FormFooter
        save={save}
        submitText={isNew ? "Aggiungi" : "Salva"}
        onCancel={onCancel}
      />
    </form>
  );
}

function CategoryForm({
  category,
  onDone,
}: {
  category?: Category;
  onDone: () => void;
}) {
  const save = useSaveCategory();
  const [name, setName] = useState(category?.name ?? "");
  const [type, setType] = useState<TransactionType>(
    category?.type ?? "EXPENSE",
  );
  const locked = !!category && category.transactionCount > 0;
  return (
    <NameForm
      label={category ? `Modifica ${category.name}` : "Nuova categoria"}
      isNew={!category}
      name={name}
      onName={setName}
      save={save}
      onSubmit={() =>
        save.mutate({ id: category?.id, name, type }, { onSuccess: onDone })
      }
      onCancel={onDone}
    >
      <Field label="Tipo" error={fieldError(save.error, "type")}>
        {(attrs) => (
          <select
            {...attrs}
            disabled={locked}
            value={type}
            onChange={(e) => setType(e.target.value as TransactionType)}
          >
            {TRANSACTION_TYPES.map((option) => (
              <option key={option} value={option}>
                {TRANSACTION_TYPE_LABELS[option]}
              </option>
            ))}
          </select>
        )}
      </Field>
      {locked && (
        <p className="text-xs text-muted">
          Il tipo non si cambia: la categoria ha dei movimenti.
        </p>
      )}
    </NameForm>
  );
}

function TagForm({ tag, onDone }: { tag?: Tag; onDone: () => void }) {
  const save = useSaveTag();
  const [name, setName] = useState(tag?.name ?? "");
  return (
    <NameForm
      label={tag ? `Modifica ${tag.name}` : "Nuova etichetta"}
      isNew={!tag}
      name={name}
      onName={setName}
      save={save}
      onSubmit={() => save.mutate({ id: tag?.id, name }, { onSuccess: onDone })}
      onCancel={onDone}
    />
  );
}

type Item = { id: string; name: string; transactionCount: number };

function Rows({
  items,
  labels,
  onEdit,
  onDelete,
  deleting,
}: {
  items: Item[];
  labels: { "aria-label"?: string; "aria-labelledby"?: string };
  onEdit: (id: string) => void;
  onDelete: (item: Item) => void;
  deleting: boolean;
}) {
  return (
    <ul {...labels} className="divide-y divide-line">
      {items.map((item) => (
        <li
          key={item.id}
          className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2.5"
        >
          <div className="min-w-0">
            <p className="font-medium wrap-anywhere">{item.name}</p>
            <p className="text-xs text-muted">
              {countText(item.transactionCount)}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              id={`edit-${item.id}`}
              aria-label={`Modifica ${item.name}`}
              onClick={() => onEdit(item.id)}
            >
              Modifica
            </Button>
            <Button
              variant="danger"
              aria-label={`Elimina ${item.name}`}
              disabled={deleting}
              onClick={() => onDelete(item)}
            >
              Elimina
            </Button>
          </div>
        </li>
      ))}
    </ul>
  );
}

function Categories() {
  const categories = useCategories();
  const remove = useDeleteCategory();
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const editing = categories.data?.find((c) => c.id === editingId);
  const saving = useIsMutating() > 0;
  const actionError = formError(remove.error);
  useFocusBack(editingId);

  function close() {
    setCreating(false);
    setEditingId(null);
  }

  return (
    <Card title="Categorie">
      <div className="flex flex-col gap-4">
        {actionError && <ErrorAlert>{actionError}</ErrorAlert>}
        {categories.isPending ? (
          <Loading />
        ) : categories.isError ? (
          <ErrorAlert>Impossibile caricare le categorie.</ErrorAlert>
        ) : (
          TRANSACTION_TYPES.map((type) => (
            <div key={type}>
              <h3
                id={`categories-${type}`}
                className="text-xs font-medium text-muted"
              >
                {TRANSACTION_TYPE_PLURALS[type]}
              </h3>
              <Rows
                items={categories.data.filter((c) => c.type === type)}
                labels={{ "aria-labelledby": `categories-${type}` }}
                deleting={remove.isPending}
                onEdit={setEditingId}
                onDelete={({ id, name }) => {
                  if (window.confirm(`Eliminare la categoria ${name}?`))
                    remove.mutate(id, focusAfterDelete(id));
                }}
              />
            </div>
          ))
        )}
        <div>
          <Button onClick={() => setCreating(true)}>
            <Plus className="size-4" aria-hidden />
            Nuova categoria
          </Button>
        </div>
      </div>
      <Modal
        title={editing ? `Modifica ${editing.name}` : "Nuova categoria"}
        open={creating || !!editing}
        busy={saving}
        onClose={close}
      >
        <CategoryForm category={editing} onDone={close} />
      </Modal>
    </Card>
  );
}

function Tags() {
  const tags = useTags();
  const remove = useDeleteTag();
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const editing = tags.data?.find((t) => t.id === editingId);
  const saving = useIsMutating() > 0;
  const actionError = formError(remove.error);

  function close() {
    setCreating(false);
    setEditingId(null);
  }

  function onDelete({ id, name, transactionCount }: Item) {
    const used =
      transactionCount > 0
        ? ` Verrà tolta da ${countText(transactionCount)}.`
        : "";
    if (window.confirm(`Eliminare l'etichetta ${name}?${used}`))
      remove.mutate(id, focusAfterDelete(id));
  }

  return (
    <Card title="Etichette">
      <div className="flex flex-col gap-4">
        {actionError && <ErrorAlert>{actionError}</ErrorAlert>}
        {tags.isPending ? (
          <Loading />
        ) : tags.isError ? (
          <ErrorAlert>Impossibile caricare le etichette.</ErrorAlert>
        ) : tags.data.length === 0 ? (
          <EmptyState>
            Nessuna etichetta. Si possono creare anche scrivendole in un
            movimento.
          </EmptyState>
        ) : (
          <Rows
            items={tags.data}
            labels={{ "aria-label": "Etichette" }}
            deleting={remove.isPending}
            onEdit={setEditingId}
            onDelete={onDelete}
          />
        )}
        <div>
          <Button onClick={() => setCreating(true)}>
            <Plus className="size-4" aria-hidden />
            Nuova etichetta
          </Button>
        </div>
      </div>
      <Modal
        title={editing ? `Modifica ${editing.name}` : "Nuova etichetta"}
        open={creating || !!editing}
        busy={saving}
        onClose={close}
      >
        <TagForm tag={editing} onDone={close} />
      </Modal>
    </Card>
  );
}

export function SettingsPage() {
  return (
    <>
      <PageHeader title="Impostazioni" />
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Categories />
        <Tags />
      </div>
    </>
  );
}
