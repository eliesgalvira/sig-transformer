import type { NumericPoint } from "@sig-transformer/solid-lightweight-charts";
import { createMemo, createSignal, flush, type Accessor } from "solid-js";
import type { WorkbenchTheme } from "./chart-presentation.js";
import {
  commitSignalDraft,
  DEFAULT_SIGNAL,
  editSignalDraft,
  findSignalError,
  toSignalDraft,
  type CommittedSignal,
  type SignalDraft,
  type SignalDraftError,
} from "./signal.js";
import {
  projectSpectrum,
  transformSignal,
  type OutputType,
} from "./transform.js";

export interface SignalWorkbench {
  readonly draft: Accessor<SignalDraft>;
  readonly committedSignal: Accessor<CommittedSignal>;
  readonly outputType: Accessor<OutputType>;
  readonly theme: Accessor<WorkbenchTheme>;
  /** Why the last generation was refused, if it was. */
  readonly draftError: Accessor<SignalDraftError | undefined>;
  /** The sampled Committed Signal. */
  readonly input: Accessor<readonly NumericPoint[]>;
  /** The selected output of its transform, within the bandwidth. */
  readonly output: Accessor<readonly NumericPoint[]>;

  readonly editDraft: (updates: Partial<SignalDraft>) => void;
  /**
   * Commits the draft, or sets `draftError` and keeps the current signal.
   * Call it from an event handler: it applies edits that are still queued.
   */
  readonly generate: () => void;
  readonly selectOutput: (outputType: OutputType) => void;
  readonly setTheme: (theme: WorkbenchTheme) => void;
}

export function createSignalWorkbench(
  initialSignal: CommittedSignal = DEFAULT_SIGNAL,
): SignalWorkbench {
  const error = findSignalError(initialSignal);
  if (error) throw new RangeError(error.message);
  const [draft, setDraft] = createSignal(toSignalDraft(initialSignal));
  const [committedSignal, setCommittedSignal] = createSignal(initialSignal);
  const [outputType, setOutputType] = createSignal<OutputType>("modulus");
  const [theme, setTheme] = createSignal<WorkbenchTheme>("dark");
  const [draftError, setDraftError] = createSignal<SignalDraftError>();

  const transform = createMemo(() => transformSignal(committedSignal()));
  const output = createMemo(() =>
    projectSpectrum(
      transform().spectrum,
      outputType(),
      committedSignal().bandwidth,
    ),
  );

  return {
    draft,
    committedSignal,
    outputType,
    theme,
    draftError,
    input: () => transform().input,
    output,

    editDraft: (updates) => {
      setDraft((current) => editSignalDraft(current, updates));
    },
    generate: () => {
      // Solid 2 reads return the last flushed value, not the queued one.
      flush();
      const result = commitSignalDraft(draft());

      if (!result.ok) {
        setDraftError(result.error);
        return;
      }

      setDraftError(undefined);
      setCommittedSignal(result.signal);
      setDraft(toSignalDraft(result.signal));
      setOutputType("modulus");
    },
    selectOutput: (next) => {
      setOutputType(next);
    },
    setTheme: (next) => {
      setTheme(next);
    },
  };
}
