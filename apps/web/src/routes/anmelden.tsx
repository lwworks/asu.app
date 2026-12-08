import { AuthLayout } from "@/components/auth/auth-layout";
import { InviteNotice } from "@/components/auth/invite-notice";
import { RedirectTo } from "@/components/auth/redirect-to";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/context/auth";
import { authClient } from "@/lib/auth-client";
import {
  authErrorMessage,
  looksLikeEmail,
  SESSION_NOT_ESTABLISHED_MESSAGE,
} from "@/lib/auth-errors";
import {
  getPostAuthTarget,
  validateAuthSearch,
  type AuthSearch,
} from "@/lib/post-auth-redirect";
import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";

export const Route = createFileRoute({
  validateSearch: validateAuthSearch,
  component: AnmeldenPage,
});

type Method = "password" | "otp";

const OTP_LENGTH = 6;
const RESEND_COOLDOWN_SECONDS = 60;

function AnmeldenPage() {
  const search = Route.useSearch();
  const { user, isLoading } = useAuth();
  const [method, setMethod] = useState<Method>("password");
  // Shared between both tabs so switching doesn't lose the address.
  const [email, setEmail] = useState(search.email ?? "");

  if (isLoading) return null;
  // Also handles the redirect after a successful sign-in: once the session
  // is refreshed, `user` is set and we leave to the target.
  if (user) return <RedirectTo href={getPostAuthTarget(search)} />;

  return (
    <AuthLayout
      title={search.einladung ? "Anmelden & beitreten" : "Anmelden"}
      description={
        search.einladung
          ? "Melde dich an, um die Einladung anzunehmen."
          : "Willkommen zurück."
      }
      aside={search.einladung && <InviteNotice code={search.einladung} />}
      footer={
        <p>
          Noch kein Konto?{" "}
          <Link
            to="/registrieren"
            search={withEmail(search, email)}
            className="font-medium text-foreground underline underline-offset-4"
          >
            Konto erstellen
          </Link>
        </p>
      }
    >
      <Tabs value={method} onValueChange={(v) => setMethod(v as Method)}>
        <TabsList className="w-full">
          <TabsTrigger value="password" className="flex-1">
            Passwort
          </TabsTrigger>
          <TabsTrigger value="otp" className="flex-1">
            E-Mail-Code
          </TabsTrigger>
        </TabsList>
        <TabsContent value="password" className="mt-4">
          <PasswordLogin
            email={email}
            onEmailChange={setEmail}
            onUseOtp={() => setMethod("otp")}
          />
        </TabsContent>
        <TabsContent value="otp" className="mt-4">
          <OtpLogin
            email={email}
            onEmailChange={setEmail}
            registerSearch={withEmail(search, email)}
          />
        </TabsContent>
      </Tabs>
    </AuthLayout>
  );
}

/** Carries the typed email over to the other auth page. */
function withEmail(search: AuthSearch, email: string): AuthSearch {
  const trimmed = email.trim();
  return trimmed ? { ...search, email: trimmed } : search;
}

/**
 * After BetterAuth reports success, wait until the session is visible to
 * the app. The page's `user` guard then navigates to the target.
 */
function useCompleteSignIn() {
  const { refreshSession } = useAuth();
  return async () => {
    const signedIn = await refreshSession();
    if (!signedIn) throw new Error(SESSION_NOT_ESTABLISHED_MESSAGE);
  };
}

function PasswordLogin({
  email,
  onEmailChange,
  onUseOtp,
}: {
  email: string;
  onEmailChange: (email: string) => void;
  onUseOtp: () => void;
}) {
  const completeSignIn = useCompleteSignIn();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  // Focus the password when the email is already known (e.g. invite link).
  const [emailPrefilled] = useState(() => email.length > 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    if (!looksLikeEmail(email)) {
      setError("Bitte gib eine gültige E-Mail-Adresse ein.");
      return;
    }
    if (!password) {
      setError("Bitte gib dein Passwort ein.");
      return;
    }
    setError("");
    setLoading(true);
    try {
      const result = await authClient.signIn.email({
        email: email.trim(),
        password,
      });
      if (result.error) {
        setError(
          authErrorMessage(result.error, "Die Anmeldung ist fehlgeschlagen.")
        );
        setLoading(false);
        return;
      }
      await completeSignIn();
      // Stay in loading state — the page navigates away.
    } catch (err) {
      setError(
        err instanceof Error && err.message === SESSION_NOT_ESTABLISHED_MESSAGE
          ? err.message
          : authErrorMessage(err, "Die Anmeldung ist fehlgeschlagen.")
      );
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
      <Field>
        <FieldLabel htmlFor="email">E-Mail</FieldLabel>
        <Input
          id="email"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          autoFocus={!emailPrefilled}
          value={email}
          onChange={(e) => onEmailChange(e.target.value)}
          disabled={loading}
          required
        />
      </Field>
      <Field>
        <FieldLabel htmlFor="password">Passwort</FieldLabel>
        <PasswordInput
          id="password"
          name="password"
          autoComplete="current-password"
          autoFocus={emailPrefilled}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          disabled={loading}
          required
        />
      </Field>
      {error && <FieldError>{error}</FieldError>}
      <Button
        type="submit"
        className="w-full"
        loading={loading}
        loadingText="Wird angemeldet…"
      >
        Anmelden
      </Button>
      <p className="text-sm text-muted-foreground">
        Passwort vergessen?{" "}
        <button
          type="button"
          onClick={onUseOtp}
          className="cursor-pointer font-medium text-foreground underline underline-offset-4"
        >
          Mit E-Mail-Code anmelden
        </button>
      </p>
    </form>
  );
}

function OtpLogin({
  email,
  onEmailChange,
  registerSearch,
}: {
  email: string;
  onEmailChange: (email: string) => void;
  /** Search params for the "Konto erstellen" link (keeps invite + email). */
  registerSearch: AuthSearch;
}) {
  const completeSignIn = useCompleteSignIn();
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [notice, setNotice] = useState("");
  const cooldown = useCountdown();
  const codeInputRef = useRef<HTMLInputElement>(null);

  const sendOtp = async (target: string) => {
    if (sending) return false;
    setError("");
    setNotice("");
    setSending(true);
    try {
      const result = await authClient.emailOtp.sendVerificationOtp({
        email: target,
        type: "sign-in",
      });
      if (result.error) {
        setError(
          authErrorMessage(result.error, "Der Code konnte nicht gesendet werden.")
        );
        return false;
      }
      cooldown.start(RESEND_COOLDOWN_SECONDS);
      return true;
    } catch (err) {
      setError(authErrorMessage(err, "Der Code konnte nicht gesendet werden."));
      return false;
    } finally {
      setSending(false);
    }
  };

  const handleRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = email.trim();
    if (!looksLikeEmail(target)) {
      setError("Bitte gib eine gültige E-Mail-Adresse ein.");
      return;
    }
    if (await sendOtp(target)) {
      setOtp("");
      setSentTo(target);
    }
  };

  const handleResend = async () => {
    if (!sentTo || cooldown.remaining > 0) return;
    if (await sendOtp(sentTo)) {
      setOtp("");
      setNotice("Wir haben dir einen neuen Code gesendet.");
      codeInputRef.current?.focus();
    }
  };

  const verify = async (code: string) => {
    if (!sentTo || verifying) return;
    if (code.length !== OTP_LENGTH) {
      setError(`Bitte gib den ${OTP_LENGTH}-stelligen Code ein.`);
      return;
    }
    setError("");
    setNotice("");
    setVerifying(true);
    try {
      const result = await authClient.signIn.emailOtp({
        email: sentTo,
        otp: code,
      });
      if (result.error) {
        setError(authErrorMessage(result.error, "Der Code ist ungültig."));
        setOtp("");
        setVerifying(false);
        codeInputRef.current?.focus();
        return;
      }
      await completeSignIn();
    } catch (err) {
      setError(
        err instanceof Error && err.message === SESSION_NOT_ESTABLISHED_MESSAGE
          ? err.message
          : authErrorMessage(err, "Die Anmeldung ist fehlgeschlagen.")
      );
      setVerifying(false);
    }
  };

  if (!sentTo) {
    return (
      <form onSubmit={handleRequest} noValidate className="flex flex-col gap-5">
        <Field>
          <FieldLabel htmlFor="otp-email">E-Mail</FieldLabel>
          <Input
            id="otp-email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            autoFocus
            value={email}
            onChange={(e) => onEmailChange(e.target.value)}
            disabled={sending}
            required
          />
          <p className="text-sm text-muted-foreground">
            Wir senden dir einen {OTP_LENGTH}-stelligen Code per E-Mail – sofern
            es zu dieser Adresse schon ein Konto gibt.
          </p>
        </Field>
        {error && <FieldError>{error}</FieldError>}
        <Button
          type="submit"
          className="w-full"
          loading={sending}
          loadingText="Code wird gesendet…"
        >
          Code senden
        </Button>
      </form>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        verify(otp);
      }}
      noValidate
      className="flex flex-col gap-5"
    >
      <p className="text-sm text-muted-foreground">
        Wir haben einen {OTP_LENGTH}-stelligen Code an{" "}
        <span className="font-medium break-words text-foreground">{sentTo}</span>{" "}
        gesendet, falls es zu dieser Adresse ein Konto gibt. Schau auch im
        Spam-Ordner nach.
      </p>
      <Field>
        <FieldLabel htmlFor="otp-code">Code</FieldLabel>
        <Input
          ref={codeInputRef}
          id="otp-code"
          name="otp"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]*"
          maxLength={OTP_LENGTH}
          placeholder={"•".repeat(OTP_LENGTH)}
          autoFocus
          value={otp}
          onChange={(e) => {
            const next = e.target.value.replace(/\D/g, "").slice(0, OTP_LENGTH);
            setOtp(next);
            if (error) setError("");
            // Submit as soon as the code is complete (typing, paste, autofill).
            if (next.length === OTP_LENGTH && otp.length !== OTP_LENGTH) {
              verify(next);
            }
          }}
          // readOnly instead of disabled keeps focus for the next attempt.
          readOnly={verifying}
          className="h-12 text-center font-mono text-2xl tracking-[0.5em] md:text-2xl"
          required
        />
      </Field>
      {error && <FieldError>{error}</FieldError>}
      {notice && !error && (
        <p role="status" className="text-sm text-muted-foreground">
          {notice}
        </p>
      )}
      <Button
        type="submit"
        className="w-full"
        loading={verifying}
        loadingText="Wird angemeldet…"
      >
        Anmelden
      </Button>
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <Button
          type="button"
          variant="link"
          size="sm"
          className="h-auto px-0 text-muted-foreground hover:text-foreground"
          onClick={() => {
            setSentTo(null);
            setOtp("");
            setError("");
            setNotice("");
          }}
          disabled={verifying}
        >
          Andere E-Mail verwenden
        </Button>
        <Button
          type="button"
          variant="link"
          size="sm"
          className="h-auto px-0 text-muted-foreground hover:text-foreground"
          onClick={handleResend}
          disabled={cooldown.remaining > 0 || sending || verifying}
          loading={sending}
          loadingText="Wird gesendet…"
        >
          {cooldown.remaining > 0
            ? `Code erneut senden (${cooldown.remaining} s)`
            : "Code erneut senden"}
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">
        Kein Code angekommen und noch kein Konto?{" "}
        <Link
          to="/registrieren"
          search={registerSearch}
          className="font-medium text-foreground underline underline-offset-4"
        >
          Konto erstellen
        </Link>
      </p>
    </form>
  );
}

/** Seconds-countdown for resend cooldowns. */
function useCountdown() {
  const [endsAt, setEndsAt] = useState(0);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (endsAt <= Date.now()) return;
    const id = setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (t >= endsAt) clearInterval(id);
    }, 250);
    return () => clearInterval(id);
  }, [endsAt]);

  return {
    remaining: Math.max(0, Math.ceil((endsAt - now) / 1000)),
    start: (seconds: number) => {
      const t = Date.now();
      setNow(t);
      setEndsAt(t + seconds * 1000);
    },
  };
}
