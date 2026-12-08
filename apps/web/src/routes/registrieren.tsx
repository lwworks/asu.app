import { AuthLayout } from "@/components/auth/auth-layout";
import { InviteNotice } from "@/components/auth/invite-notice";
import { RedirectTo } from "@/components/auth/redirect-to";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { useAuth } from "@/context/auth";
import { authClient } from "@/lib/auth-client";
import {
  authErrorMessage,
  isUserExistsError,
  looksLikeEmail,
  SESSION_NOT_ESTABLISHED_MESSAGE,
} from "@/lib/auth-errors";
import {
  getPostAuthTarget,
  validateAuthSearch,
  type AuthSearch,
} from "@/lib/post-auth-redirect";
import { Link } from "@tanstack/react-router";
import { useRef, useState } from "react";

export const Route = createFileRoute({
  validateSearch: validateAuthSearch,
  component: RegistrierenPage,
});

const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;

type Errors = {
  name?: string;
  email?: string;
  password?: string;
  form?: string;
  userExists?: boolean;
};

function RegistrierenPage() {
  const search = Route.useSearch();
  const { user, isLoading, refreshSession } = useAuth();
  const invite = search.einladung;

  const [name, setName] = useState("");
  const [email, setEmail] = useState(search.email ?? "");
  const [password, setPassword] = useState("");
  // Invites are bound to one address: lock the prefilled email, but allow
  // unlocking in case the person wants to use another address anyway.
  const [emailLocked, setEmailLocked] = useState(!!(invite && search.email));
  const [errors, setErrors] = useState<Errors>({});
  const [loading, setLoading] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);

  if (isLoading) return null;
  // Also handles the redirect after a successful sign-up.
  if (user) return <RedirectTo href={getPostAuthTarget(search)} />;

  const validate = (): Errors => {
    const next: Errors = {};
    if (!name.trim()) next.name = "Bitte gib deinen Namen ein.";
    if (!looksLikeEmail(email))
      next.email = "Bitte gib eine gültige E-Mail-Adresse ein.";
    if (password.length < MIN_PASSWORD_LENGTH)
      next.password = `Das Passwort muss mindestens ${MIN_PASSWORD_LENGTH} Zeichen lang sein.`;
    else if (password.length > MAX_PASSWORD_LENGTH)
      next.password = `Das Passwort darf höchstens ${MAX_PASSWORD_LENGTH} Zeichen lang sein.`;
    return next;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    const validation = validate();
    setErrors(validation);
    if (Object.keys(validation).length > 0) return;

    setLoading(true);
    try {
      const result = await authClient.signUp.email({
        name: name.trim(),
        email: email.trim(),
        password,
      });
      if (result.error) {
        setErrors({
          form: authErrorMessage(
            result.error,
            "Die Registrierung ist fehlgeschlagen."
          ),
          userExists: isUserExistsError(result.error),
        });
        setLoading(false);
        return;
      }
      // Wait until the new session is visible; the `user` guard above then
      // navigates to the target (onboarding, invite or redirect).
      if (!(await refreshSession())) {
        setErrors({ form: SESSION_NOT_ESTABLISHED_MESSAGE });
        setLoading(false);
      }
    } catch (err) {
      setErrors({
        form: authErrorMessage(err, "Die Registrierung ist fehlgeschlagen."),
      });
      setLoading(false);
    }
  };

  const signInSearch: AuthSearch = email.trim()
    ? { ...search, email: email.trim() }
    : search;

  return (
    <AuthLayout
      title={invite ? "Konto erstellen & beitreten" : "Konto erstellen"}
      description={
        invite
          ? "Erstelle dein Konto, um der Einladung zu folgen."
          : "Leg dein persönliches Konto an. Danach erstellst du deine Organisation oder trittst einer bei."
      }
      step={invite ? undefined : { current: 1, total: 2 }}
      aside={invite && <InviteNotice code={invite} />}
      footer={
        <p>
          Bereits ein Konto?{" "}
          <Link
            to="/anmelden"
            search={signInSearch}
            className="font-medium text-foreground underline underline-offset-4"
          >
            Anmelden
          </Link>
        </p>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
        <Field data-invalid={!!errors.name || undefined}>
          <FieldLabel htmlFor="name">Name</FieldLabel>
          <Input
            id="name"
            name="name"
            autoComplete="name"
            autoCapitalize="words"
            placeholder="Vorname Nachname"
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-invalid={!!errors.name || undefined}
            aria-describedby={errors.name ? "name-error" : undefined}
            disabled={loading}
            required
          />
          {errors.name && <FieldError id="name-error">{errors.name}</FieldError>}
        </Field>
        <Field data-invalid={!!errors.email || undefined}>
          <FieldLabel htmlFor="email">E-Mail</FieldLabel>
          <div className="flex gap-2">
            <Input
              ref={emailRef}
              id="email"
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              readOnly={emailLocked}
              aria-invalid={!!errors.email || undefined}
              aria-describedby={
                errors.email
                  ? "email-error"
                  : emailLocked
                    ? "email-hint"
                    : undefined
              }
              className={emailLocked ? "bg-muted/50 text-muted-foreground" : undefined}
              disabled={loading}
              required
            />
            {emailLocked && (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setEmailLocked(false);
                  setTimeout(() => emailRef.current?.select(), 0);
                }}
                disabled={loading}
              >
                Ändern
              </Button>
            )}
          </div>
          {errors.email ? (
            <FieldError id="email-error">{errors.email}</FieldError>
          ) : (
            emailLocked && (
              <FieldDescription id="email-hint">
                Die Einladung gilt nur für diese E-Mail-Adresse.
              </FieldDescription>
            )
          )}
        </Field>
        <Field data-invalid={!!errors.password || undefined}>
          <FieldLabel htmlFor="password">Passwort</FieldLabel>
          <PasswordInput
            id="password"
            name="password"
            autoComplete="new-password"
            minLength={MIN_PASSWORD_LENGTH}
            maxLength={MAX_PASSWORD_LENGTH}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-invalid={!!errors.password || undefined}
            aria-describedby={errors.password ? "password-error" : "password-hint"}
            disabled={loading}
            required
          />
          {errors.password ? (
            <FieldError id="password-error">{errors.password}</FieldError>
          ) : (
            <FieldDescription id="password-hint">
              Mindestens {MIN_PASSWORD_LENGTH} Zeichen.
            </FieldDescription>
          )}
        </Field>
        {errors.form && (
          <FieldError>
            {errors.form}
            {errors.userExists && (
              <>
                {" "}
                <Link
                  to="/anmelden"
                  search={signInSearch}
                  className="font-medium underline underline-offset-4"
                >
                  Zur Anmeldung
                </Link>
              </>
            )}
          </FieldError>
        )}
        <Button
          type="submit"
          className="w-full"
          loading={loading}
          loadingText="Konto wird erstellt…"
        >
          {invite ? "Konto erstellen & beitreten" : "Konto erstellen"}
        </Button>
      </form>
    </AuthLayout>
  );
}
