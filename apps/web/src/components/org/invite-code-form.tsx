import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/cn";
import { parseInviteInput } from "@/lib/invite-format";
import { useNavigate } from "@tanstack/react-router";
import { useId, useState } from "react";

/**
 * "Ich habe einen Einladungscode": takes a code (or a pasted invite link)
 * and opens the invite page, which shows the org and handles accepting.
 */
export function InviteCodeForm({
  autoFocus = false,
  className,
}: {
  autoFocus?: boolean;
  className?: string;
}) {
  const navigate = useNavigate();
  const id = useId();
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    const code = parseInviteInput(value);
    if (!code) {
      setError(
        value.trim()
          ? "Das sieht nicht nach einem Einladungscode aus. Prüfe deine Eingabe."
          : "Bitte gib deinen Einladungscode ein."
      );
      return;
    }
    setError(null);
    setLoading(true);
    await navigate({ to: "/einladung/$code", params: { code } });
  };

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className={cn("space-y-3", className)}
    >
      <Field data-invalid={!!error || undefined}>
        <FieldLabel htmlFor={`${id}-code`}>Einladungscode</FieldLabel>
        <div className="flex gap-2">
          <Input
            id={`${id}-code`}
            name="invite-code"
            autoComplete="off"
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            placeholder="z. B. K7MQ2XPA"
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              if (error) setError(null);
            }}
            autoFocus={autoFocus}
            aria-invalid={!!error || undefined}
            aria-describedby={error ? `${id}-error` : `${id}-hint`}
            className="min-w-0 flex-1 font-mono uppercase placeholder:normal-case placeholder:font-sans"
          />
          <Button
            type="submit"
            variant="outline"
            loading={loading}
            className="shrink-0"
          >
            Weiter
          </Button>
        </div>
        {error ? (
          <FieldError id={`${id}-error`}>{error}</FieldError>
        ) : (
          <FieldDescription id={`${id}-hint`}>
            Du findest den Code in der Einladungs-E-Mail. Du kannst auch den
            ganzen Link einfügen.
          </FieldDescription>
        )}
      </Field>
    </form>
  );
}
