import { applyTheme } from "@/lib/theme";
import { uiSettings$ } from "@/livestore/queries/ui-settings";
import { useStore } from "@livestore/react";
import { useEffect } from "react";

/** Applies the theme from the ui settings to the document. */
export function ThemeSync() {
  const { store } = useStore();
  const { theme } = store.useQuery(uiSettings$);
  useEffect(() => applyTheme(theme), [theme]);
  return null;
}
