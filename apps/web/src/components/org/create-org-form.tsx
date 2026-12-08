import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { createOrg, errorMessage, type OrgSummary } from "@/lib/api";
import { cn } from "@/lib/cn";
import { useState } from "react";

const MIN_LENGTH = 2;
const MAX_LENGTH = 80;

/**
 * Creates an organization (name only). The caller decides what happens
 * next (typically `refreshOrgs()` → `switchOrg(org.orgId)` → navigate).
 * `onCreated` may be async; the button keeps spinning until it resolves.
 */
export function CreateOrgForm({
  onCreated,
  submitLabel = "Organisation erstellen",
  autoFocus = true,
  className,
}: {
  onCreated: (org: OrgSummary) => void | Promise<void>;
  submitLabel?: string;
  autoFocus?: boolean;
  className?: string;
}) {
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    const trimmed = name.trim();
    if (trimmed.length < MIN_LENGTH) {
      setError(`Der Name muss mindestens ${MIN_LENGTH} Zeichen lang sein.`);
      return;
    }
    if (trimmed.length > MAX_LENGTH) {
      setError(`Der Name darf höchstens ${MAX_LENGTH} Zeichen lang sein.`);
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const org = await createOrg(trimmed);
      await onCreated(org);
    } catch (err) {
      setError(
        errorMessage(err, "Die Organisation konnte nicht erstellt werden.")
      );
      setLoading(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className={cn("space-y-6", className)}
    >
      <Field data-invalid={!!error || undefined}>
        <FieldLabel htmlFor="org-name">Name der Organisation</FieldLabel>
        <Input
          id="org-name"
          name="organization"
          autoComplete="organization"
          placeholder="Freiwillige Feuerwehr Musterstadt"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            if (error) setError(null);
          }}
          autoFocus={autoFocus}
          maxLength={MAX_LENGTH}
          aria-invalid={!!error || undefined}
          aria-describedby={error ? "org-name-error" : "org-name-hint"}
          disabled={loading}
          required
        />
        {error ? (
          <FieldError id="org-name-error">{error}</FieldError>
        ) : (
          <FieldDescription id="org-name-hint">
            Den Namen und das Wappen kannst du später in den Einstellungen
            ändern.
          </FieldDescription>
        )}
      </Field>
      <Button
        type="submit"
        className="w-full"
        loading={loading}
        loadingText="Wird erstellt…"
      >
        {submitLabel}
      </Button>
    </form>
  );
}
