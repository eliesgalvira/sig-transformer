import {
  DEFAULT_SIGNAL,
  findSignalError,
  toSignalDraft,
  WAVEFORMS,
  type CommittedSignal,
  type SignalDraft,
} from "./signal.js";

export type WorkbenchTheme = "dark" | "cream";

/** Everything the browser remembers, in one localStorage document. */
export interface WorkbenchDocument {
  readonly draft: SignalDraft;
  readonly committed: CommittedSignal;
  readonly theme: WorkbenchTheme;
}

/** `workbench-theme.js` reads the theme from the same key before first paint. */
export const STORAGE_KEY = "signal-workbench";

type Fields = Readonly<Record<string, unknown>>;

function isFields(value: unknown): value is Fields {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readStored(): Fields {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "");
    return isFields(stored) ? stored : {};
  } catch {
    // Absent, malformed, or blocked by the browser's privacy settings.
    return {};
  }
}

/** Whether `value` has the fields of `example`, with the same types. */
function hasShapeOf<T extends object>(value: unknown, example: T): value is T {
  return (
    isFields(value) &&
    Object.entries(example).every(
      ([field, sample]) => typeof value[field] === typeof sample,
    ) &&
    WAVEFORMS.some((waveform) => waveform === value.waveform)
  );
}

/** Reads the document, replacing each part that is missing or invalid. */
export function readWorkbench(): WorkbenchDocument {
  const { draft, committed, theme } = readStored();
  const signal =
    hasShapeOf(committed, DEFAULT_SIGNAL) && !findSignalError(committed)
      ? committed
      : DEFAULT_SIGNAL;
  const signalDraft = toSignalDraft(signal);

  return {
    draft: hasShapeOf(draft, signalDraft) ? draft : signalDraft,
    committed: signal,
    theme: theme === "cream" ? "cream" : "dark",
  };
}

/** Replaces the given parts and keeps what other pages and tabs stored. */
export function saveWorkbench(changes: Partial<WorkbenchDocument>): void {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ ...readStored(), ...changes }),
    );
  } catch {
    // Storage is full or blocked. The page keeps working without it.
  }
}
