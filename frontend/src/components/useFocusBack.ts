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
