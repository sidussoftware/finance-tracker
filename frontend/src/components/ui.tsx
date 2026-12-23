import { LoaderCircle, X } from "lucide-react";
import {
  type ButtonHTMLAttributes,
  type ReactNode,
  useEffect,
  useId,
  useRef,
} from "react";
import { Link } from "react-router";

type Variant = "primary" | "secondary" | "danger";

const BUTTON =
  "inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:cursor-not-allowed aria-disabled:opacity-50";

const VARIANTS: Record<Variant, string> = {
  primary:
    "border-transparent bg-accent-fill text-white hover:bg-accent-fill-hover",
  secondary: "border-line bg-surface text-ink hover:bg-surface-2",
  danger: "border-line bg-surface text-bad hover:bg-bad-soft",
};

/** `aria-disabled` instead of `disabled` keeps the focus on a button that its own click turns off. */
export function Button({
  variant = "secondary",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      type="button"
      {...props}
      onClick={props["aria-disabled"] ? undefined : props.onClick}
      className={`${BUTTON} ${VARIANTS[variant]}`}
    />
  );
}

/** A link that looks like a button. */
export function ButtonLink({
  to,
  variant = "secondary",
  children,
}: {
  to: string;
  variant?: Variant;
  children: ReactNode;
}) {
  return (
    <Link to={to} className={`${BUTTON} ${VARIANTS[variant]}`}>
      {children}
    </Link>
  );
}

export function Card({
  title,
  children,
}: {
  title?: ReactNode;
  children: ReactNode;
}) {
  const titleId = useId();
  if (!title) return <div className="card p-4 sm:p-5">{children}</div>;
  return (
    <section className="card p-4 sm:p-5" aria-labelledby={titleId}>
      <h2 id={titleId} className="mb-3 text-sm font-semibold">
        {title}
      </h2>
      {children}
    </section>
  );
}

export function PageHeader({
  title,
  actions,
}: {
  title: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <h1
        id="page-title"
        tabIndex={-1}
        className="text-xl font-semibold tracking-tight"
      >
        {title}
      </h1>
      {actions && (
        <div className="flex flex-wrap items-end gap-2">{actions}</div>
      )}
    </div>
  );
}

export function ErrorAlert({
  id,
  children,
}: {
  id?: string;
  children: ReactNode;
}) {
  return (
    <p
      id={id}
      role="alert"
      className="rounded-lg bg-bad-soft px-3 py-2 text-sm text-bad"
    >
      {children}
    </p>
  );
}

export function Loading() {
  return (
    <p className="flex items-center gap-2 py-8 text-sm text-muted">
      <LoaderCircle className="size-4 animate-spin" aria-hidden />
      Caricamento…
    </p>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-line px-6 py-10 text-center text-sm">
      {children}
    </div>
  );
}

export function Badge({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex max-w-full items-center rounded-full bg-surface-2 px-2 py-0.5 text-xs font-medium wrap-anywhere text-ink-2">
      {children}
    </span>
  );
}

/** Native dialog: the browser traps the focus and gives it back on close. */
export function Modal({
  title,
  open,
  busy = false,
  onClose,
  children,
}: {
  title: string;
  open: boolean;
  /** While true the dialog can't be closed, so what a save answers is seen. */
  busy?: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  function show(dialog: HTMLDialogElement) {
    dialog.showModal();
    // The browser would start from the close button.
    dialog
      .querySelector<HTMLElement>("input:not([type=radio]), :checked, select")
      ?.focus();
  }

  useEffect(() => {
    const dialog = ref.current!;
    if (open && !dialog.open) show(dialog);
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={(e) => {
        // A second Escape closes the dialog even when the first was refused.
        if (open && busy) show(e.currentTarget);
        else onClose();
      }}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-line bg-surface text-ink shadow-xl backdrop:bg-black/40"
    >
      {open && (
        <>
          <header className="flex items-center justify-between gap-3 border-b border-line px-5 py-3">
            <h2
              id={titleId}
              className="min-w-0 text-base font-semibold wrap-anywhere"
            >
              {title}
            </h2>
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              aria-label="Chiudi"
              className="rounded-md p-1 text-muted hover:bg-surface-2 disabled:opacity-50"
            >
              <X className="size-4" aria-hidden />
            </button>
          </header>
          <div className="px-5 py-4">{children}</div>
        </>
      )}
    </dialog>
  );
}
