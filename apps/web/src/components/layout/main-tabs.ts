export type HeaderTab = {
  label: string;
  href: string;
  /** Only active on exactly this path (default). `false` also matches sub-pages. */
  exact?: boolean;
  /** Plain link outside the app router, opened in a new tab (e.g. the docs). */
  external?: boolean;
};

/** Public docs (apps/site), served under /docs on the app's domain. */
export const DOCS_URL = import.meta.env.VITE_DOCS_URL ?? "/docs/";

export const MAIN_TABS: HeaderTab[] = [
  { label: "Einsätze", href: "/einsaetze" },
  { label: "Personal", href: "/personal" },
  { label: "Einstellungen", href: "/einstellungen", exact: false },
  { label: "Anleitung", href: DOCS_URL, external: true },
];
