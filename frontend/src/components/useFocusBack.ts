import { useEffect, useRef } from "react";

/**
 * Editing a row can move it to another list, and the button that had the focus is gone with it:
 * give the focus to `edit-<id>`, the edit button in the new place.
 */
export function useFocusBack(editingId: string | null) {
  const lastEdited = useRef<string>(null);
  useEffect(() => {
    if (editingId) lastEdited.current = editingId;
    else if (lastEdited.current && document.activeElement === document.body)
      document.getElementById(`edit-${lastEdited.current}`)?.focus();
  }, [editingId]);
}

/** For what takes the focused control away and leaves nothing near it. */
export const focusTitle = () => document.getElementById("page-title")?.focus();

/**
 * Deleting a row takes the focus with it: give it to the edit button of the row next to it, or to
 * the title when it was the only one. After a refusal the row is still there and gets it back.
 */
export function focusAfterDelete(id: string) {
  const row = document.getElementById(`edit-${id}`);
  const rows = [
    ...(row?.closest("ul")?.querySelectorAll<HTMLElement>("[id^=edit-]") ?? []),
  ];
  const index = rows.findIndex((other) => other === row);
  const neighbour = rows[index + 1] ?? rows[index - 1];
  return {
    onSuccess: () => (neighbour ? neighbour.focus() : focusTitle()),
    onError: () => row?.focus(),
  };
}
