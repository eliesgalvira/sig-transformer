import {
  getMaxBandwidth,
  LIMITS,
  MIN_BANDWIDTH,
  type NumericField,
  type SignalDraft,
  type Waveform,
} from "./signal.js";

export interface FieldPolicy {
  readonly label: string;
  readonly help: string;
  readonly min: number;
  readonly max: number;
  readonly step: number;
}

const PULSES: readonly Waveform[] = ["square", "triangle"];
const FIXED: readonly Waveform[] = ["exp", "sign"];
const IGNORED = "This field is currently ignored for the selected waveform.";

function getFrequencyText(waveform: Waveform): Pick<FieldPolicy, "label" | "help"> {
  if (waveform === "square") {
    return {
      label: "Duration (P):",
      help: "Sets the width of the square pulse.",
    };
  }
  if (waveform === "triangle") {
    return {
      label: "Duration (2P):",
      help: "Sets the base width of the triangle pulse.",
    };
  }
  return {
    label: "Frequency (f₀):",
    help: FIXED.includes(waveform)
      ? IGNORED
      : "Controls how quickly the function oscillates across the interval.",
  };
}

function getPhaseText(waveform: Waveform): Pick<FieldPolicy, "label" | "help"> {
  if (PULSES.includes(waveform)) {
    return {
      label: "Translate (X):",
      help: "Shifts the waveform left or right on the x-axis.",
    };
  }
  return {
    label: "Phase (ϕ):",
    help: FIXED.includes(waveform)
      ? IGNORED
      : "Offsets the waveform horizontally within each cycle.",
  };
}

export const WAVEFORM_TEXT = {
  label: "Waveform:",
  help: "Chooses which function shape will be generated.",
};

/** How each numeric field is presented and constrained for a Signal Draft. */
export function getFieldPolicies(
  draft: SignalDraft,
): Readonly<Record<NumericField, FieldPolicy>> {
  const maxBandwidth = getMaxBandwidth(draft);

  return {
    start: {
      label: "Start:",
      help: "Sets where the sampled interval begins.",
      ...LIMITS.start,
      step: 0.1,
    },
    end: {
      label: "End:",
      help: "Sets where the sampled interval ends.",
      ...LIMITS.end,
      step: 0.1,
    },
    amplitude: {
      label: "Amplitude (A):",
      help: "Controls the height or strength of the waveform.",
      ...LIMITS.amplitude,
      step: 0.1,
    },
    frequency: {
      ...getFrequencyText(draft.waveform),
      ...LIMITS.frequency,
      step: 0.1,
    },
    phase: {
      ...getPhaseText(draft.waveform),
      ...LIMITS.phase,
      step: 0.01,
    },
    interval: {
      label: "Interval (T):",
      help: "Sets the sampling step between generated points.",
      ...LIMITS.interval,
      step: 0.01,
    },
    bandwidth: {
      label: `BW (<= ${maxBandwidth} Hz):`,
      help: "Limits how much of the frequency spectrum is displayed.",
      min: MIN_BANDWIDTH,
      max: maxBandwidth,
      step: 0.1,
    },
  };
}
