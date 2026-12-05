import { createEffect, onSettled, type Accessor } from "solid-js";
import {
  readWorkbench,
  saveWorkbench,
  STORAGE_KEY,
  type WorkbenchTheme,
} from "./workbench-storage.js";

/** Reflects the theme in the document and in storage, and follows other tabs. */
export function bindTheme(
  theme: Accessor<WorkbenchTheme>,
  setTheme: (theme: WorkbenchTheme) => void,
): void {
  createEffect(
    theme,
    (next) => {
      document.documentElement.dataset.workbenchTheme = next;
      saveWorkbench({ theme: next });
    },
    { defer: true },
  );

  onSettled(() => {
    const follow = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY) setTheme(readWorkbench().theme);
    };
    window.addEventListener("storage", follow);
    return () => {
      window.removeEventListener("storage", follow);
    };
  });
}
