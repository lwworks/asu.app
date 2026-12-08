import {
  createContext,
  useContext,
  useState,
  type ReactNode,
} from "react";
import { authClient } from "@/lib/auth-client";

type User = {
  id: string;
  email: string;
  name: string;
  /** Stored file key of the avatar, see `userAvatarKey`. */
  image: string | null;
};

type AuthContextValue = {
  user: User | null;
  isLoading: boolean;
  signOut: () => Promise<void>;
  /**
   * Re-fetches the session and resolves once `user` reflects it. Call this
   * after sign-in/sign-up before navigating into protected routes, so the
   * route guards don't see the stale signed-out state.
   * Resolves to `true` when a user is signed in afterwards.
   */
  refreshSession: () => Promise<boolean>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const session = authClient.useSession();

  // BetterAuth flips `isPending` back to true on every refetch while signed
  // out (window focus, sign-in signal, ...). Only treat the *initial* load as
  // loading, otherwise sign-in forms unmount mid-submit and pages flash blank.
  const [settled, setSettled] = useState(false);
  if (!settled && !session.isPending) setSettled(true);

  const user = session.data?.user
    ? {
        id: session.data.user.id,
        email: session.data.user.email,
        name: session.data.user.name,
        image: session.data.user.image ?? null,
      }
    : null;

  // Resolves once `user` is null, so callers can navigate right after.
  const signOut = async () => {
    await authClient.signOut();
    await session.refetch();
  };

  const refreshSession = async () => {
    await session.refetch();
    return !!authClient.$store.atoms.session?.get()?.data?.user;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading: !settled && session.isPending,
        signOut,
        refreshSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}

export function AuthGate({
  children,
  fallback,
}: {
  children: ReactNode;
  fallback: ReactNode;
}) {
  const { user, isLoading } = useAuth();
  if (isLoading) return null;
  if (!user) return fallback;
  return children;
}
