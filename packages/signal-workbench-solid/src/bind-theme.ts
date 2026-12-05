import { createEffect, onSettled, type Accessor } from "solid-js";
import {
  readWorkbench,
  saveWorkbench,
  STORAGE_KEY,
  type WorkbenchTheme,
} from "./workbench-storage.js";

/**
 * Reflects the theme in the document and follows what other tabs and pages
 * store. Returns what the theme switch calls, which is all that stores it.
 */
export function bindTheme(
  theme: Accessor<WorkbenchTheme>,
  setTheme: (theme: WorkbenchTheme) => void,
): (theme: WorkbenchTheme) => void {
  createEffect(
    theme,
    (next) => {
      document.documentElement.dataset.workbenchTheme = next;
    },
    { defer: true },
  );

  onSettled(() => {
    const followStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY) setTheme(readWorkbench().theme);
    };
    // A page in the back/forward cache may have missed the storage event.
    const followHistory = (event: PageTransitionEvent) => {
      if (event.persisted) setTheme(readWorkbench().theme);
    };
    window.addEventListener("storage", followStorage);
    window.addEventListener("pageshow", followHistory);
    return () => {
      window.removeEventListener("storage", followStorage);
      window.removeEventListener("pageshow", followHistory);
    };
  });

  return (next) => {
    setTheme(next);
    saveWorkbench({ theme: next });
  };
}
