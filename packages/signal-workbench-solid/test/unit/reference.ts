/**
 * The current app's implementation, which this package must reproduce. Delete
 * this file and the tests that use it together with the app's `src`.
 */
import * as Effect from "effect/Effect";
import { getSignalChartLegend } from "@/features/signal-workbench/chart-presentation";
import {
  decodeDraftToSignalParams,
  mergeSignalDraft,
} from "@/features/signal-workbench/model";
import { rowsToSignalData } from "@/features/signal-workbench/selectors";
import { computeFFTEffect } from "@/lib/fft/computations";
import type { SignalParams } from "@/lib/types/signal";
import type { CommittedSignal, SignalDraft } from "../../src/signal.js";
import type { OutputType } from "../../src/transform.js";

function toParams(signal: CommittedSignal): SignalParams {
  return {
    a: signal.start,
    b: signal.end,
    signalShape: signal.waveform,
    amplitude: signal.amplitude,
    frequency: signal.frequency,
    phase: signal.phase,
    interval: signal.interval,
    freqrange: signal.bandwidth,
  };
}

const toPoint = ({ time, value }: { time: number; value: number }) => ({
  x: time,
  y: value,
});

export const reference = {
  charts(signal: CommittedSignal, outputType: OutputType) {
    const rows = Effect.runSync(computeFFTEffect(toParams(signal)));
    const data = rowsToSignalData(rows, signal.bandwidth, outputType);
    return {
      input: data.inputSignal.map(toPoint),
      output: data.outputSignalSliced.map(toPoint),
    };
  },

  formulas(signal: CommittedSignal, outputType: OutputType) {
    const legend = getSignalChartLegend(toParams(signal), outputType);
    const withoutDelimiters = (latex: string) =>
      latex.replace(/^\\\( /, "").replace(/ \\\)$/, "");
    return {
      input: withoutDelimiters(legend.inputSymbolName),
      output: withoutDelimiters(legend.outputSymbolName),
    };
  },

  editDraft(draft: SignalDraft, updates: Partial<SignalDraft>): SignalDraft {
    return mergeSignalDraft(draft, updates);
  },

  /** The committed parameters, or the message shown to the user. */
  commit(draft: SignalDraft): SignalParams | string {
    try {
      return decodeDraftToSignalParams(draft);
    } catch (error) {
      return (error as Error).message;
    }
  },

  toParams,
};
