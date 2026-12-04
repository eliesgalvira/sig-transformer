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
import { reference } from "./reference.js";

const variants: Record<string, Partial<CommittedSignal>> = {
  default: {},
  shifted: { start: -7.3, end: 11, phase: 0.7, frequency: 1.5, amplitude: -2 },
  coarse: { start: -2, end: 2, interval: 0.1, frequency: 0.4, bandwidth: 4.5 },
  largest: { start: -50, end: 50, interval: 0.01, bandwidth: 49 },
};

describe.each(WAVEFORMS)("%s", (waveform) => {
  it.each(Object.keys(variants))("matches the current app: %s", (name) => {
    const signal = { ...DEFAULT_SIGNAL, ...variants[name], waveform };
    const { input, spectrum } = transformSignal(signal);

    for (const outputType of OUTPUT_TYPES) {
      const output = projectSpectrum(spectrum, outputType, signal.bandwidth);
      expect({ input, output }).toEqual(reference.charts(signal, outputType));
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
