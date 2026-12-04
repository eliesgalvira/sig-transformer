import type { NumericPoint } from "@sig-transformer/solid-lightweight-charts";
import { nextPowerOfTwo } from "pragma-dsp/core";
import { FFT } from "pragma-dsp/xform/fourier";
import { countSamples, type CommittedSignal, type Waveform } from "./signal.js";

export const OUTPUT_TYPES = ["real", "imaginary", "modulus"] as const;

export type OutputType = (typeof OUTPUT_TYPES)[number];

/** One frequency of the transform, with every output the user can select. */
export type SpectrumBin = Readonly<Record<OutputType, number>> & {
  readonly frequency: number;
};

export interface SignalTransform {
  readonly input: readonly NumericPoint[];
  readonly spectrum: readonly SpectrumBin[];
}

type Sampler = (time: number, signal: CommittedSignal) => number;

function isZero(value: number): boolean {
  return Math.abs(value) <= 1e-12;
}

const samplers: Record<Waveform, Sampler> = {
  square: (time, { amplitude, frequency, phase, interval }) =>
    Math.abs(time - phase) <= frequency / 2 + interval / 2 ? amplitude : 0,
  triangle: (time, { amplitude, frequency, phase }) =>
    amplitude * Math.max(0, 1 - Math.abs(time - phase) / frequency),
  sinc: (time, { amplitude, frequency, phase }) => {
    const angle = frequency * Math.PI * time - phase;
    return isZero(angle) ? amplitude : (amplitude * Math.sin(angle)) / angle;
  },
  cos: (time, { amplitude, frequency, phase }) =>
    amplitude * Math.cos(2 * Math.PI * frequency * time + phase),
  sin: (time, { amplitude, frequency, phase }) =>
    amplitude * Math.sin(2 * Math.PI * frequency * time + phase),
  exp: (time, { amplitude }) => amplitude * Math.exp(time),
  sign: (time) => (isZero(time) ? 0 : Math.sign(time)),
};

/** Rounds away floating-point noise, which would otherwise plot as ripple. */
function denoise(value: number): number {
  const rounded = Math.round(value * 1e5) / 1e5;
  return Object.is(rounded, -0) ? 0 : rounded;
}

/** Samples a Committed Signal and approximates its continuous transform. */
export function transformSignal(signal: CommittedSignal): SignalTransform {
  const { start, interval } = signal;
  const sampler = samplers[signal.waveform];
  const samples = Array.from({ length: countSamples(signal) }, (_, index) => {
    const x = start + index * interval;
    return { x, y: sampler(x, signal) };
  });

  const size = nextPowerOfTwo(samples.length);
  const padded = new Float64Array(size);
  padded.set(samples.map(({ y }) => y));
  const { real, imag } = new FFT(size).forward(padded);

  const center = Math.floor(size / 2);
  const spectrum = Array.from({ length: size }, (_, index): SpectrumBin => {
    // The FFT puts frequency 0 first; the chart puts it in the middle.
    const bin = (index + center) % size;
    const frequency = (index - center) / (size * interval);
    // The FFT assumes sampling starts at 0; rotate each bin back to `start`.
    const angle = -2 * Math.PI * frequency * start;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const re = (real[bin] * cos - imag[bin] * sin) * interval;
    const im = (real[bin] * sin + imag[bin] * cos) * interval;

    return {
      frequency,
      real: denoise(re),
      imaginary: denoise(im),
      modulus: denoise(Math.hypot(re, im)),
    };
  });

  return {
    input: samples.map(({ x, y }) => ({ x: denoise(x), y: denoise(y) })),
    spectrum,
  };
}

/** The selected output, limited to the frequencies within `bandwidth`. */
export function projectSpectrum(
  spectrum: readonly SpectrumBin[],
  outputType: OutputType,
  bandwidth: number,
): readonly NumericPoint[] {
  return spectrum
    .filter(({ frequency }) => Math.abs(frequency) <= bandwidth)
    .map((bin) => ({ x: bin.frequency, y: bin[outputType] }));
}
