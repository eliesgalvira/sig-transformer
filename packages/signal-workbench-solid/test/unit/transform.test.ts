import { describe, expect, it } from "vitest";
import {
  DEFAULT_SIGNAL,
  WAVEFORMS,
  type CommittedSignal,
} from "../../src/signal.js";
import {
  OUTPUT_TYPES,
  projectSpectrum,
  transformSignal,
} from "../../src/transform.js";

/** The integral the FFT approximates, summed directly from the samples. */
function directTransform(
  samples: readonly number[],
  { start, interval }: CommittedSignal,
  frequency: number,
) {
  let real = 0;
  let imaginary = 0;
  samples.forEach((sample, index) => {
    const angle = -2 * Math.PI * frequency * (start + index * interval);
    real += sample * Math.cos(angle) * interval;
    imaginary += sample * Math.sin(angle) * interval;
  });
  return { real, imaginary, modulus: Math.hypot(real, imaginary) };
}

const variants: Record<string, Partial<CommittedSignal>> = {
  centered: { start: -2, end: 2, interval: 0.1, bandwidth: 4.5 },
  shifted: {
    start: -7.3,
    end: 11,
    interval: 0.1,
    phase: 0.7,
    frequency: 1.5,
    amplitude: -2,
  },
};

describe.each(WAVEFORMS)("%s", (waveform) => {
  it.each(Object.keys(variants))("matches the direct sum: %s", (name) => {
    const signal = { ...DEFAULT_SIGNAL, ...variants[name], waveform };
    const { input, spectrum } = transformSignal(signal);
    const samples = input.map(({ y }) => y);
    // Samples are rounded to 1e-5 for plotting, so the sum is off by as much.
    const digits = waveform === "exp" ? 1 : 3;

    for (const bin of spectrum) {
      const direct = directTransform(samples, signal, bin.frequency);
      for (const outputType of OUTPUT_TYPES) {
        expect(bin[outputType]).toBeCloseTo(direct[outputType], digits);
      }
    }
  });

  it("produces plottable points", () => {
    const signal = { ...DEFAULT_SIGNAL, waveform };
    const { input, spectrum } = transformSignal(signal);

    for (const points of [input, projectSpectrum(spectrum, "modulus", 4)]) {
      expect(points.length).toBeGreaterThan(0);
      points.forEach(({ x, y }, index) => {
        expect(Number.isFinite(y)).toBe(true);
        expect(x).toBeGreaterThan(points[index - 1]?.x ?? -Infinity);
      });
    }
  });
});

it("finds the two lines of a cosine", () => {
  const { spectrum } = transformSignal({
    ...DEFAULT_SIGNAL,
    waveform: "cos",
    frequency: 2,
  });
  const peaks = [...spectrum]
    .sort((a, b) => b.modulus - a.modulus)
    .slice(0, 2)
    .map(({ frequency }) => Math.round(frequency * 10) / 10);

  expect(peaks.sort((a, b) => a - b)).toEqual([-2, 2]);
});

it("samples the whole interval and spaces the bins by the padded length", () => {
  const { input, spectrum } = transformSignal({
    ...DEFAULT_SIGNAL,
    start: -2,
    end: 2,
    interval: 0.1,
  });

  expect(input).toHaveLength(41);
  expect(input[0]?.x).toBe(-2);
  expect(input.at(-1)?.x).toBe(2);
  expect(spectrum).toHaveLength(64);
  expect(spectrum[32]?.frequency).toBe(0);
  expect(spectrum[33]?.frequency).toBeCloseTo(1 / 6.4, 12);
});

it("keeps only the frequencies within the bandwidth, on both sides", () => {
  const { spectrum } = transformSignal(DEFAULT_SIGNAL);
  const output = projectSpectrum(spectrum, "real", 1.5);

  expect(output[0]?.x).toBeCloseTo(-1.5, 1);
  expect(output.at(-1)?.x).toBeCloseTo(1.5, 1);
  expect(output.every(({ x }) => Math.abs(x) <= 1.5)).toBe(true);
});
