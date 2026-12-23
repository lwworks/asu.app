import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useEffect, useState } from "react";

/**
 * Text input with an explicit save button. Enter saves, Escape resets.
 * `onSave` throws with a user-facing message on failure.
 */
export function SaveableNameInput({
  id,
  value: initial,
  onSave,
  minLength = 1,
  inputMode,
}: {
  id?: string;
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
  value: string;
  onSave: (value: string) => Promise<void>;
  minLength?: number;
}) {
  const [value, setValue] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Bumped after a save, so the input shows the stored value even when it
  // did not change (e.g. an empty input that falls back to the same default).
  const [saveCount, setSaveCount] = useState(0);

  useEffect(() => setValue(initial), [initial, saveCount]);

  const trimmed = value.trim();
  const dirty = trimmed !== initial;
  const canSave = dirty && trimmed.length >= minLength && !saving;

  const save = async () => {
    if (!canSave) return;
    setError(null);
    setSaving(true);
    try {
      await onSave(trimmed);
      setSaveCount((count) => count + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unbekannter Fehler");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-1">
      <div className="flex gap-2">
        <Input
          id={id}
          inputMode={inputMode}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              void save();
            } else if (e.key === "Escape") {
              setValue(initial);
            }
          }}
          disabled={saving}
        />
        <Button
          type="button"
          variant="secondary"
          onClick={save}
          disabled={!canSave}
        >
          {saving ? "Speichere…" : "Speichern"}
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
