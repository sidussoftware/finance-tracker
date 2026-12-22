import { ApiError } from "./client";

/** What a refused request says about one field. */
export const fieldError = (error: Error | null, field: string) =>
  error instanceof ApiError
    ? error.errors.find((e) => e.field === field)?.message
    : undefined;

/** The message for an error that no field shows. */
export function formError(error: Error | null) {
  if (!error) return null;
  if (error instanceof ApiError && error.errors.length > 0)
    return "Correggi i campi evidenziati.";
  return error instanceof ApiError && error.status < 500
    ? error.detail
    : "Operazione non riuscita. Riprova.";
}
