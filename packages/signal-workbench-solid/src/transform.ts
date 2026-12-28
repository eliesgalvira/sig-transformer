import type { NumericPoint } from "@sig-transformer/solid-lightweight-charts";
import { nextPowerOfTwo } from "pragma-dsp/core";
import { FFT } from "pragma-dsp/xform/fourier";
import {
  countSamples,
  getWaveformParameters,
  type CommittedSignal,
} from "./signal.js";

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

type Sampler = (time: number) => number;

function isZero(value: number): boolean {
  return Math.abs(value) <= 1e-12;
}

function createSampler(signal: CommittedSignal): Sampler {
  const params = getWaveformParameters(signal);
  switch (params.waveform) {
    case "square": {
      const halfSpan = params.duration / 2 + signal.interval / 2;
      return (time) =>
        Math.abs(time - params.shift) <= halfSpan ? params.amplitude : 0;
    }
    case "triangle":
      return (time) =>
        params.amplitude *
        Math.max(0, 1 - Math.abs(time - params.shift) / params.halfWidth);
    case "sinc":
      return (time) => {
        const angle = Math.PI * params.bandwidthHz * time - params.phaseRad;
        return isZero(angle)
          ? params.amplitude
          : (params.amplitude * Math.sin(angle)) / angle;
      };
    case "cos":
      return (time) =>
        params.amplitude *
        Math.cos(2 * Math.PI * params.frequencyHz * time + params.phaseRad);
    case "sin":
      return (time) =>
        params.amplitude *
        Math.sin(2 * Math.PI * params.frequencyHz * time + params.phaseRad);
    case "exp":
      return (time) => params.amplitude * Math.exp(time);
    case "sign":
      return (time) => (isZero(time) ? 0 : Math.sign(time));
  }
}

/** Rounds away floating-point noise, which would otherwise plot as ripple. */
function denoise(value: number): number {
  const rounded = Math.round(value * 1e5) / 1e5;
  return Object.is(rounded, -0) ? 0 : rounded;
}

/** Samples a Committed Signal and approximates its continuous transform. */
export function transformSignal(signal: CommittedSignal): SignalTransform {
  const { start, interval } = signal;
  const sample = createSampler(signal);
  const samples = Array.from({ length: countSamples(signal) }, (_, index) => {
    const x = start + index * interval;
    return { x, y: sample(x) };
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
