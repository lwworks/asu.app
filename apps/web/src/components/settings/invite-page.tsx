import { Header } from "@/components/layout/header";
import { Main } from "@/components/layout/main";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useOrg } from "@/context/org";
import {
  createInvites,
  errorMessage,
  type CreateInvitesResult,
  type InviteSkipReason,
  type Role,
} from "@/lib/api";
import { cn } from "@/lib/cn";
import { Link } from "@tanstack/react-router";
import {
  AlertCircleIcon,
  ArrowLeftIcon,
  CircleCheckIcon,
  CircleSlashIcon,
  LockIcon,
  MailCheckIcon,
  MailIcon,
  SendIcon,
} from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { EmailChipsInput } from "./email-chips-input";
import { isValidEmail, mergeEmails, parseEmails } from "./email-list";
import { ROLE_DESCRIPTIONS, ROLE_LABELS } from "./shared";

const MAX_EMAILS = 20;

const SKIP_REASONS: Record<InviteSkipReason, string> = {
  already_member: "ist bereits Mitglied",
  invalid: "ungültige Adresse",
  send_failed: "E-Mail konnte nicht gesendet werden",
};

const TABS = [
  { label: "Einsätze", href: "/" },
  { label: "Personal", href: "/personal" },
  { label: "Einstellungen", href: "/einstellungen" },
];

const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;

export function InvitePage() {
  const { currentOrg } = useOrg();
  const isAdmin = currentOrg?.role === "admin";

  return (
    <>
      <Header tabs={TABS} />
      <Main className="overflow-y-auto">
        <div className="max-w-2xl space-y-4 p-4 sm:p-8">
          <Button
            asChild
            variant="ghost"
            size="sm"
            className="-ml-2 text-muted-foreground hover:text-foreground"
          >
            <Link to="/einstellungen">
              <ArrowLeftIcon aria-hidden="true" />
              Einstellungen
            </Link>
          </Button>
          {currentOrg &&
            (isAdmin ? (
              <InviteCard orgId={currentOrg.orgId} orgName={currentOrg.name} />
            ) : (
              <NotAllowedCard />
            ))}
        </div>
      </Main>
    </>
  );
}

function NotAllowedCard() {
  return (
    <Card className="w-full gap-0 py-0">
      <CardHeader className="border-b bg-white/4 pt-6">
        <CardTitle className="text-2xl">Mitglieder einladen</CardTitle>
      </CardHeader>
      <CardContent className="flex items-start gap-3 py-6 text-sm">
        <LockIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
        <p className="text-muted-foreground">
          Nur Admins können neue Mitglieder einladen. Wende dich an einen Admin
          deiner Organisation – du findest sie in den Einstellungen unter
          „Mitglieder“.
        </p>
      </CardContent>
      <CardFooter className="border-t bg-white/4 py-4">
        <Button asChild variant="outline">
          <Link to="/einstellungen">Zurück zu den Einstellungen</Link>
        </Button>
      </CardFooter>
    </Card>
  );
}

function InviteCard({ orgId, orgName }: { orgId: string; orgName: string }) {
  const [emails, setEmails] = useState<string[]>([]);
  const [draft, setDraft] = useState("");
  const [role, setRole] = useState<Role>("member");
  const [duplicates, setDuplicates] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CreateInvitesResult | null>(null);

  // Whatever is still in the text field counts too.
  const all = draft.trim()
    ? mergeEmails(emails, parseEmails(draft)).list
    : emails;
  const valid = all.filter(isValidEmail);
  const invalidCount = all.length - valid.length;
  const tooMany = all.length > MAX_EMAILS;
  const canSubmit = valid.length > 0 && !tooMany && !submitting;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!canSubmit) {
      if (all.length === 0)
        setError("Bitte gib mindestens eine E-Mail-Adresse ein.");
      return;
    }
    setEmails(all);
    setDraft("");
    setError(null);
    setSubmitting(true);
    try {
      const res = await createInvites(orgId, valid, role);
      const invalid = all
        .filter((email) => !isValidEmail(email))
        .map((email) => ({ email, reason: "invalid" as const }));
      setResult({ created: res.created, skipped: [...invalid, ...res.skipped] });
    } catch (err) {
      // `rate_limited` / `too_many` come with a clear German message.
      setError(
        errorMessage(err, "Die Einladungen konnten nicht gesendet werden.")
      );
    } finally {
      setSubmitting(false);
    }
  };

  const reset = () => {
    setResult(null);
    setEmails([]);
    setDraft("");
    setDuplicates(0);
    setError(null);
  };

  if (result) {
    return <InviteResult result={result} role={role} onInviteMore={reset} />;
  }

  const counterId = "invite-emails-counter";
  const hintId = "invite-emails-hint";

  return (
    <Card className="w-full gap-0 py-0">
      <CardHeader className="border-b bg-white/4 pt-6">
        <CardTitle className="text-2xl">Mitglieder einladen</CardTitle>
        <CardDescription>
          Lade Personen per E-Mail zu <strong className="font-medium text-foreground">{orgName}</strong> ein.
        </CardDescription>
      </CardHeader>
      <form onSubmit={handleSubmit} noValidate>
        <CardContent className="py-6">
          <FieldGroup>
            <Field data-invalid={tooMany || undefined}>
              <div className="flex items-baseline justify-between gap-4">
                <FieldLabel htmlFor="invite-emails">E-Mail-Adressen</FieldLabel>
                <span
                  id={counterId}
                  className={cn(
                    "text-xs tabular-nums text-muted-foreground",
                    tooMany && "font-medium text-destructive"
                  )}
                >
                  {all.length} / {MAX_EMAILS}
                </span>
              </div>
              <EmailChipsInput
                id="invite-emails"
                emails={emails}
                draft={draft}
                onEmailsChange={(next) => {
                  setEmails(next);
                  setError(null);
                }}
                onDraftChange={setDraft}
                onDuplicates={setDuplicates}
                disabled={submitting}
                invalid={tooMany}
                describedBy={`${hintId} ${counterId}`}
                autoFocus
              />
              <div id={hintId} aria-live="polite" className="space-y-1">
                {tooMany ? (
                  <p className="text-sm text-destructive">
                    Du kannst höchstens {MAX_EMAILS} Personen auf einmal
                    einladen. Entferne{" "}
                    {plural(all.length - MAX_EMAILS, "Adresse", "Adressen")}.
                  </p>
                ) : (
                  <FieldDescription>
                    Füge eine oder mehrere Adressen ein – getrennt durch Komma,
                    Semikolon, Leerzeichen oder Zeilenumbruch. Auch Listen aus
                    deinem E-Mail-Programm funktionieren.
                  </FieldDescription>
                )}
                {invalidCount > 0 && (
                  <p className="flex items-start gap-1.5 text-sm text-destructive">
                    <AlertCircleIcon className="mt-0.5 size-3.5 shrink-0" />
                    <span>
                      {invalidCount === 1
                        ? "1 Adresse ist ungültig und wird übersprungen."
                        : `${invalidCount} Adressen sind ungültig und werden übersprungen.`}{" "}
                      Klicke darauf, um sie zu korrigieren.
                    </span>
                  </p>
                )}
                {duplicates > 0 && (
                  <p className="text-sm text-muted-foreground">
                    {duplicates === 1
                      ? "1 doppelte Adresse wurde ignoriert."
                      : `${duplicates} doppelte Adressen wurden ignoriert.`}
                  </p>
                )}
              </div>
            </Field>

            <Field>
              <FieldLabel htmlFor="invite-role">Rolle</FieldLabel>
              <Select
                value={role}
                onValueChange={(v) => setRole(v as Role)}
                disabled={submitting}
              >
                <SelectTrigger
                  id="invite-role"
                  className="w-full sm:w-56"
                  aria-describedby="invite-role-hint"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="member">{ROLE_LABELS.member}</SelectItem>
                  <SelectItem value="admin">{ROLE_LABELS.admin}</SelectItem>
                </SelectContent>
              </Select>
              <FieldDescription id="invite-role-hint">
                {ROLE_DESCRIPTIONS[role]} Du kannst die Rolle später jederzeit
                ändern.
              </FieldDescription>
            </Field>

            <div className="flex items-start gap-3 rounded-md border bg-white/4 p-3 text-sm text-muted-foreground">
              <MailIcon className="mt-0.5 size-4 shrink-0 text-primary" />
              <p>
                Jede Person bekommt eine E-Mail mit einem persönlichen Link. Der
                Link ist <span className="text-foreground">7 Tage gültig</span>{" "}
                und funktioniert nur mit der eingeladenen E-Mail-Adresse.
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-foreground"
              >
                <AlertCircleIcon className="mt-0.5 size-4 shrink-0 text-destructive" />
                <span>{error}</span>
              </div>
            )}
          </FieldGroup>
        </CardContent>
        <CardFooter className="flex-col-reverse gap-2 border-t bg-white/4 py-4 sm:flex-row sm:justify-end">
          <Button asChild variant="ghost" className="w-full sm:w-auto">
            <Link to="/einstellungen">Abbrechen</Link>
          </Button>
          <Button
            type="submit"
            className="w-full sm:w-auto"
            disabled={!canSubmit && !submitting && all.length > 0}
            loading={submitting}
            loadingText="Wird gesendet…"
          >
            <SendIcon />
            {valid.length > 1
              ? `${valid.length} Einladungen senden`
              : valid.length === 1
                ? "Einladung senden"
                : "Einladungen senden"}
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}

function InviteResult({
  result,
  role,
  onInviteMore,
}: {
  result: CreateInvitesResult;
  role: Role;
  onInviteMore: () => void;
}) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const sent = result.created.length;

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <Card className="w-full gap-0 py-0">
      <CardHeader className="border-b bg-white/4 pt-6">
        <div className="flex items-start gap-3">
          {sent > 0 ? (
            <CircleCheckIcon className="mt-0.5 size-6 shrink-0 text-primary" />
          ) : (
            <CircleSlashIcon className="mt-0.5 size-6 shrink-0 text-destructive" />
          )}
          <div className="space-y-2">
            <h2
              ref={headingRef}
              tabIndex={-1}
              className="text-2xl leading-none font-semibold text-foreground outline-none"
            >
              {sent > 0
                ? `${plural(sent, "Einladung", "Einladungen")} gesendet`
                : "Keine Einladungen gesendet"}
            </h2>
            <p className="text-sm text-muted-foreground">
              {sent > 0
                ? `${sent === 1 ? "Die Person bekommt" : "Die Personen bekommen"} jetzt eine E-Mail und ${sent === 1 ? "kann" : "können"} als ${ROLE_LABELS[role]} beitreten. Bis dahin findest du ${sent === 1 ? "die Einladung" : "die Einladungen"} in den Einstellungen unter „Offene Einladungen“.`
                : "Für keine der Adressen konnte eine Einladung verschickt werden."}
            </p>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-6 py-6">
        {sent > 0 && (
          <section aria-labelledby="invite-sent-title" className="space-y-2">
            <h3
              id="invite-sent-title"
              className="text-sm font-medium text-foreground"
            >
              Eingeladen
            </h3>
            <ul className="divide-y rounded-md border">
              {result.created.map((invite) => (
                <li
                  key={invite.id}
                  className="flex items-center gap-2 px-3 py-2 text-sm"
                >
                  <MailCheckIcon className="size-4 shrink-0 text-primary" />
                  <span className="truncate text-foreground">
                    {invite.email}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
        {result.skipped.length > 0 && (
          <section aria-labelledby="invite-skipped-title" className="space-y-2">
            <h3
              id="invite-skipped-title"
              className="text-sm font-medium text-foreground"
            >
              Nicht eingeladen ({result.skipped.length})
            </h3>
            <ul className="divide-y rounded-md border">
              {result.skipped.map((skip) => (
                <li
                  key={skip.email}
                  className="flex flex-col gap-0.5 px-3 py-2 text-sm sm:flex-row sm:items-center sm:gap-2"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <AlertCircleIcon className="size-4 shrink-0 text-destructive" />
                    <span className="truncate text-foreground">
                      {skip.email}
                    </span>
                  </span>
                  <span className="pl-6 text-muted-foreground sm:pl-0">
                    <span className="hidden sm:inline">– </span>
                    {SKIP_REASONS[skip.reason] ?? "nicht eingeladen"}
                  </span>
                </li>
              ))}
            </ul>
            {result.skipped.some((s) => s.reason === "send_failed") && (
              <p className="text-sm text-muted-foreground">
                Wenn die E-Mail nicht gesendet werden konnte, versuche es
                später noch einmal.
              </p>
            )}
          </section>
        )}
      </CardContent>
      <CardFooter className="flex-col-reverse gap-2 border-t bg-white/4 py-4 sm:flex-row sm:justify-end">
        <Button
          type="button"
          variant="outline"
          className="w-full sm:w-auto"
          onClick={onInviteMore}
        >
          Weitere einladen
        </Button>
        <Button asChild className="w-full sm:w-auto">
          <Link to="/einstellungen">Zurück zu den Einstellungen</Link>
        </Button>
      </CardFooter>
    </Card>
  );
}
