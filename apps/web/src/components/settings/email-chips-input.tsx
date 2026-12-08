import { cn } from "@/lib/cn";
import { AlertCircleIcon, XIcon } from "lucide-react";
import { useRef, type ClipboardEvent, type KeyboardEvent } from "react";
import {
  SEPARATOR_RE,
  isValidEmail,
  mergeEmails,
  parseEmails,
} from "./email-list";

export function EmailChipsInput({
  id,
  emails,
  draft,
  onEmailsChange,
  onDraftChange,
  onDuplicates,
  disabled,
  invalid,
  describedBy,
  autoFocus,
}: {
  id: string;
  emails: string[];
  draft: string;
  onEmailsChange: (emails: string[]) => void;
  onDraftChange: (draft: string) => void;
  /** Called with the number of ignored duplicates (0 resets any hint). */
  onDuplicates?: (count: number) => void;
  disabled?: boolean;
  invalid?: boolean;
  describedBy?: string;
  autoFocus?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  const add = (text: string) => {
    const parsed = parseEmails(text);
    if (parsed.length === 0) return;
    const { list, duplicates } = mergeEmails(emails, parsed);
    onEmailsChange(list);
    onDuplicates?.(duplicates);
  };

  const commitDraft = () => {
    if (!draft.trim()) return;
    add(draft);
    onDraftChange("");
  };

  const removeAt = (index: number) => {
    onEmailsChange(emails.filter((_, i) => i !== index));
    onDuplicates?.(0);
  };

  /** Moves a chip back into the text field so it can be corrected. */
  const edit = (index: number) => {
    const email = emails[index];
    const rest = emails.filter((_, i) => i !== index);
    // Keep whatever was being typed as a chip instead of losing it.
    onEmailsChange(
      draft.trim() ? mergeEmails(rest, parseEmails(draft)).list : rest
    );
    onDraftChange(email);
    onDuplicates?.(0);
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === "," || e.key === ";" || e.key === " ") {
      // Enter on an empty field submits the form as usual.
      if (!draft.trim()) {
        if (e.key !== "Enter") e.preventDefault();
        return;
      }
      e.preventDefault();
      commitDraft();
    } else if (e.key === "Tab" && draft.trim()) {
      // Commit, but let focus move on.
      commitDraft();
    } else if (e.key === "Backspace" && draft === "" && emails.length > 0) {
      e.preventDefault();
      edit(emails.length - 1);
    }
  };

  const handlePaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const text = e.clipboardData.getData("text");
    // A single address without separators: let the browser insert it.
    if (!SEPARATOR_RE.test(text.trim()) && !text.includes("<")) return;
    e.preventDefault();
    add(`${draft} ${text}`);
    onDraftChange("");
  };

  const handleChange = (value: string) => {
    // Typed or autocompleted separators (e.g. mobile keyboards) commit too.
    if (SEPARATOR_RE.test(value) && !value.includes("<")) {
      const parts = value.split(SEPARATOR_RE);
      const rest = parts.pop() ?? "";
      add(parts.join(" "));
      onDraftChange(rest);
    } else {
      onDraftChange(value);
    }
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) inputRef.current?.focus();
      }}
      aria-disabled={disabled || undefined}
      className={cn(
        "flex min-h-28 w-full cursor-text flex-wrap content-start items-start gap-1.5 rounded-md border border-input bg-transparent p-2 shadow-xs transition-[color,box-shadow] dark:bg-input/30",
        "focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50",
        invalid &&
          "border-destructive ring-destructive/20 dark:ring-destructive/40",
        disabled && "pointer-events-none opacity-50"
      )}
    >
      {emails.length > 0 && (
        <ul className="contents" aria-label="Hinzugefügte Adressen">
          {emails.map((email, index) => {
            const valid = isValidEmail(email);
            return (
              <li
                key={email}
                className={cn(
                  "flex h-7 max-w-full items-center gap-1 rounded-md border pl-2 pr-0.5 text-sm",
                  valid
                    ? "border-border bg-muted text-foreground"
                    : "border-destructive/60 bg-destructive/10 text-destructive"
                )}
              >
                {valid ? (
                  <span className="truncate">{email}</span>
                ) : (
                  <button
                    type="button"
                    onClick={() => edit(index)}
                    className="flex min-w-0 cursor-pointer items-center gap-1 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                    title="Klicken zum Korrigieren"
                  >
                    <AlertCircleIcon className="size-3.5 shrink-0" />
                    <span className="truncate">{email}</span>
                    <span className="sr-only">
                      {" "}
                      – ungültige Adresse, zum Korrigieren auswählen
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    removeAt(index);
                    inputRef.current?.focus();
                  }}
                  disabled={disabled}
                  aria-label={`${email} entfernen`}
                  className="flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-sm text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
                >
                  <XIcon className="size-3.5" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <input
        ref={inputRef}
        id={id}
        type="text"
        inputMode="email"
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        autoFocus={autoFocus}
        value={draft}
        disabled={disabled}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        placeholder={
          emails.length === 0
            ? "name@feuerwehr.de, weitere@feuerwehr.de …"
            : "Weitere Adresse …"
        }
        onChange={(e) => handleChange(e.target.value)}
        onKeyDown={handleKeyDown}
        onPaste={handlePaste}
        onBlur={commitDraft}
        className="h-7 min-w-48 flex-1 bg-transparent px-1 text-sm text-foreground outline-none placeholder:text-muted-foreground"
      />
    </div>
  );
}
