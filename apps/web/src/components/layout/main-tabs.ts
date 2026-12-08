export type HeaderTab = {
  label: string;
  href: string;
  /** Only active on exactly this path (default). `false` also matches sub-pages. */
  exact?: boolean;
};

export const MAIN_TABS: HeaderTab[] = [
  { label: "Einsätze", href: "/" },
  { label: "Personal", href: "/personal" },
  { label: "Einstellungen", href: "/einstellungen", exact: false },
];
