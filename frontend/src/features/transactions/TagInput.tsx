import { X } from "lucide-react";
import { type InputHTMLAttributes, useId, useRef } from "react";
import { Button } from "../../components/ui";
import { withTag } from "./withTag";

/** Tags by name. The caller owns `text`, so it can save a tag that was typed but not added. */
export function TagInput({
  value,
  onChange,
  text,
  onTextChange,
  suggestions,
  attrs,
}: {
  value: string[];
  onChange: (tags: string[]) => void;
  text: string;
  onTextChange: (text: string) => void;
  suggestions: string[];
  attrs: InputHTMLAttributes<HTMLInputElement>;
}) {
  const listId = useId();
  const input = useRef<HTMLInputElement>(null);

  function add() {
    onChange(withTag(value, text));
    onTextChange("");
    input.current?.focus();
  }

  return (
    <>
      <div className="flex gap-2">
        <input
          {...attrs}
          ref={input}
          list={listId}
          autoComplete="off"
          maxLength={50}
          value={text}
          onChange={(e) => onTextChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter" || text.trim() === "") return;
            e.preventDefault();
            add();
          }}
        />
        <datalist id={listId}>
          {suggestions.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </datalist>
        <Button aria-label="Aggiungi etichetta" onClick={add}>
          Aggiungi
        </Button>
      </div>
      {value.length > 0 && (
        <ul aria-label="Etichette scelte" className="flex flex-wrap gap-1.5">
          {value.map((tag) => (
            <li
              key={tag}
              className="flex max-w-full items-center gap-1 rounded-full bg-surface-2 py-0.5 pr-1 pl-2.5 text-xs font-medium text-ink-2"
            >
              <span className="min-w-0 wrap-anywhere">{tag}</span>
              <button
                type="button"
                aria-label={`Togli ${tag}`}
                className="rounded-full p-1 hover:bg-line"
                onClick={() => {
                  onChange(value.filter((other) => other !== tag));
                  input.current?.focus();
                }}
              >
                <X className="size-3.5" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
