export const WAVEFORMS = [
  "square",
  "triangle",
  "sinc",
  "cos",
  "sin",
  "exp",
  "sign",
] as const;

export type Waveform = (typeof WAVEFORMS)[number];

/** A validated set of waveform parameters: what the charts show. */
export interface CommittedSignal {
  readonly start: number;
  readonly end: number;
  readonly waveform: Waveform;
  readonly amplitude: number;
  readonly frequency: number;
  readonly phase: number;
  readonly interval: number;
  readonly bandwidth: number;
}

export type NumericField = Exclude<keyof CommittedSignal, "waveform">;

/** The same parameters as typed by the user, not yet validated. */
export type SignalDraft = Readonly<Record<NumericField, string>> & {
  readonly waveform: Waveform;
};

export interface SignalDraftError {
  readonly field: NumericField | "interval-range";
  readonly message: string;
}

export type CommitResult =
  | { readonly ok: true; readonly signal: CommittedSignal }
  | { readonly ok: false; readonly error: SignalDraftError };

export const DEFAULT_SIGNAL: CommittedSignal = {
  start: -20,
  end: 20,
  waveform: "sinc",
  amplitude: 1,
  frequency: 1,
  phase: 0,
  interval: 0.01,
  bandwidth: 4,
};

export const LIMITS = {
  start: { min: -50, max: -1 },
  end: { min: 1, max: 50 },
  amplitude: { min: -100, max: 100 },
  frequency: { min: 0.1, max: 50 },
  phase: { min: -100, max: 100 },
  interval: { min: 0.01, max: 0.1 },
} as const;

export const MIN_BANDWIDTH = 0.1;
/** Used while the sampled range is incomplete or invalid. */
const FALLBACK_MAX_BANDWIDTH = 50;

export function toSignalDraft(signal: CommittedSignal): SignalDraft {
  return {
    start: String(signal.start),
    end: String(signal.end),
    waveform: signal.waveform,
    amplitude: String(signal.amplitude),
    frequency: String(signal.frequency),
    phase: String(signal.phase),
    interval: String(signal.interval),
    bandwidth: String(signal.bandwidth),
  };
}

/** The highest displayable frequency for a sampled range, floored to 0.1 Hz. */
export function getMaxBandwidth(
  range: Pick<SignalDraft, "start" | "end" | "interval">,
): number {
  const start = Number.parseFloat(range.start);
  const end = Number.parseFloat(range.end);
  const interval = Number.parseFloat(range.interval);

  const samples = Math.ceil((end - start) / interval);

  // Also false when any of the three is not a number.
  if (!(interval > 0 && samples > 0 && samples < Infinity)) {
    return FALLBACK_MAX_BANDWIDTH;
  }

  return (
    Math.floor(
      (10 * (samples - Math.round(samples / 2))) / (samples * interval),
    ) / 10
  );
}

function clampBandwidth(draft: SignalDraft): SignalDraft {
  const maxBandwidth = getMaxBandwidth(draft);

  return Number.parseFloat(draft.bandwidth) > maxBandwidth
    ? { ...draft, bandwidth: String(maxBandwidth) }
    : draft;
}

export function editSignalDraft(
  draft: SignalDraft,
  updates: Partial<SignalDraft>,
): SignalDraft {
  return clampBandwidth({ ...draft, ...updates });
}

function parseField(value: string): number {
  return value.trim() === "" ? Number.NaN : Number(value);
}

export function findSignalError(signal: CommittedSignal): SignalDraftError | undefined {
  const numericFields = [
    "start",
    "end",
    "amplitude",
    "frequency",
    "phase",
    "interval",
    "bandwidth",
  ] as const;
  for (const field of numericFields) {
    if (!Number.isFinite(signal[field])) {
      return { field, message: `${field} must be a finite number.` };
    }
  }

  const { start, end, interval, bandwidth } = signal;
  if (end <= start) {
    return {
      field: "interval-range",
      message: "End must be greater than Start.",
    };
  }
  if (interval <= 0) {
    return { field: "interval", message: "Interval must be greater than 0." };
  }

  const boundedFields = [
    "start",
    "end",
    "amplitude",
    "frequency",
    "phase",
    "interval",
  ] as const;
  for (const field of boundedFields) {
    const { min, max } = LIMITS[field];
    if (signal[field] < min || signal[field] > max) {
      return { field, message: `${field} must be between ${min} and ${max}.` };
    }
  }

  const maxBandwidth = getMaxBandwidth(toSignalDraft(signal));
  if (bandwidth < MIN_BANDWIDTH || bandwidth > maxBandwidth) {
    return {
      field: "bandwidth",
      message: `bandwidth must be between ${MIN_BANDWIDTH} and ${maxBandwidth}.`,
    };
  }

  return undefined;
}

export function countSamples(
  signal: Pick<CommittedSignal, "start" | "end" | "interval">,
): number {
  return Math.ceil((signal.end - signal.start) / signal.interval) + 1;
}

/** Waveform-specific parameter roles and units shared by sampling and formulas. */
export type WaveformParameters =
  | {
      readonly waveform: "square";
      readonly amplitude: number;
      readonly duration: number;
      readonly shift: number;
    }
  | {
      readonly waveform: "triangle";
      readonly amplitude: number;
      readonly halfWidth: number;
      readonly shift: number;
    }
  | {
      readonly waveform: "sinc";
      readonly amplitude: number;
      readonly bandwidthHz: number;
      readonly phaseRad: number;
    }
  | {
      readonly waveform: "cos" | "sin";
      readonly amplitude: number;
      readonly frequencyHz: number;
      readonly phaseRad: number;
    }
  | {
      readonly waveform: "exp";
      readonly amplitude: number;
    }
  | {
      readonly waveform: "sign";
      readonly symmetric: boolean;
    };

export function getWaveformParameters(
  signal: CommittedSignal,
): WaveformParameters {
  switch (signal.waveform) {
    case "square":
      return {
        waveform: "square",
        amplitude: signal.amplitude,
        duration: signal.frequency,
        shift: signal.phase,
      };
    case "triangle":
      return {
        waveform: "triangle",
        amplitude: signal.amplitude,
        halfWidth: signal.frequency,
        shift: signal.phase,
      };
    case "sinc":
      return {
        waveform: "sinc",
        amplitude: signal.amplitude,
        bandwidthHz: signal.frequency,
        phaseRad: signal.phase,
      };
    case "cos":
    case "sin":
      return {
        waveform: signal.waveform,
        amplitude: signal.amplitude,
        frequencyHz: signal.frequency,
        phaseRad: signal.phase,
      };
    case "exp":
      return {
        waveform: "exp",
        amplitude: signal.amplitude,
      };
    case "sign":
      return {
        waveform: "sign",
        symmetric: signal.start + signal.end === 0,
      };
  }
}

/** Validates a Signal Draft, reporting the first problem found. */
export function commitSignalDraft(draft: SignalDraft): CommitResult {
  const clamped = clampBandwidth(draft);
  const signal: CommittedSignal = {
    start: parseField(clamped.start),
    end: parseField(clamped.end),
    waveform: clamped.waveform,
    amplitude: parseField(clamped.amplitude),
    frequency: parseField(clamped.frequency),
    phase: parseField(clamped.phase),
    interval: parseField(clamped.interval),
    bandwidth: parseField(clamped.bandwidth),
  };
  const error = findSignalError(signal);

  return error === undefined ? { ok: true, signal } : { ok: false, error };
}
