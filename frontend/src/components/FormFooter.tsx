import { formError } from "../api/errors";
import { Button, ErrorAlert } from "./ui";

/** The end of a dialog's form: what the save answered, and the buttons. */
export function FormFooter({
  save,
  submitText,
  onCancel,
}: {
  save: { error: Error | null; isPending: boolean };
  submitText: string;
  onCancel: () => void;
}) {
  const message = formError(save.error);
  return (
    <>
      {message && <ErrorAlert>{message}</ErrorAlert>}
      <div className="flex justify-end gap-2">
        <Button onClick={onCancel} disabled={save.isPending}>
          Annulla
        </Button>
        <Button type="submit" variant="primary" disabled={save.isPending}>
          {submitText}
        </Button>
      </div>
    </>
  );
}
