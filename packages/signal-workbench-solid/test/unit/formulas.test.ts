import katex from "katex";
import { describe, expect, it } from "vitest";
import {
  FORMULA_TEMPLATES,
  getInputFormula,
  getOutputFormula,
  selectInputFormula,
  selectOutputFormula,
  type FormulaTemplateKey,
} from "../../src/formulas.js";
import { renderFormula } from "../../src/katex-formula.jsx";
import {
  countSamples,
  DEFAULT_SIGNAL,
  WAVEFORMS,
  type CommittedSignal,
} from "../../src/signal.js";
import {
  OUTPUT_TYPES,
  transformSignal,
  type SpectrumBin,
} from "../../src/transform.js";

const cases = WAVEFORMS.flatMap((waveform) =>
  OUTPUT_TYPES.flatMap((outputType) =>
    [0, 0.5, -2].map((phase) => ({ waveform, outputType, phase })),
  ),
);

function nearestBin(
  spectrum: readonly SpectrumBin[],
  frequency: number,
): SpectrumBin {
  return spectrum.reduce((best, bin) =>
    Math.abs(bin.frequency - frequency) < Math.abs(best.frequency - frequency)
      ? bin
      : best,
  );
}

/** Direct continuous Fourier Riemann sum from an independent time-domain expression. */
function directTransform(
  signal: CommittedSignal,
  evaluate: (time: number) => number,
  frequency: number,
): Readonly<{ real: number; imaginary: number; modulus: number }> {
  const count = countSamples(signal);
  let real = 0;
  let imaginary = 0;
  for (let index = 0; index < count; index += 1) {
    const time = signal.start + index * signal.interval;
    const value = evaluate(time);
    const angle = -2 * Math.PI * frequency * time;
    real += value * Math.cos(angle) * signal.interval;
    imaginary += value * Math.sin(angle) * signal.interval;
  }
  return { real, imaginary, modulus: Math.hypot(real, imaginary) };
}

describe("pre-rendered formula templates", () => {
  const entries = Object.entries(FORMULA_TEMPLATES) as [
    FormulaTemplateKey,
    string,
  ][];

  it.each(entries)(
    "%s is valid KaTeX and matches the build-time HTML byte-for-byte",
    (key, latex) => {
      const html = katex.renderToString(latex, {
        throwOnError: true,
        strict: "error",
      });
      expect(html).toContain('class="katex"');
      expect(html).not.toContain("katex-error");
      expect(renderFormula(key)).toBe(html);
    },
  );
});

describe.each(cases)(
  "$waveform, $outputType, phase $phase",
  ({ waveform, outputType, phase }) => {
    const signal = {
      ...DEFAULT_SIGNAL,
      waveform,
      phase,
      amplitude: -1.5,
      end: 12.5,
    };
    const input = getInputFormula(signal);
    const output = getOutputFormula(signal, outputType);

    it("matches the build-time pre-rendered HTML byte-for-byte", () => {
      expect(renderFormula(selectInputFormula(signal))).toBe(
        katex.renderToString(input, { throwOnError: true, strict: "error" }),
      );
      expect(renderFormula(selectOutputFormula(signal, outputType))).toBe(
        katex.renderToString(output, { throwOnError: true, strict: "error" }),
      );
    });
  },
);

it("matches the formula snapshot across waveforms, outputs and phases", () => {
  expect(
    Object.fromEntries(
      cases.map(({ waveform, outputType, phase }) => {
        const signal = {
          ...DEFAULT_SIGNAL,
          waveform,
          phase,
          amplitude: -1.5,
          end: 12.5,
        };
        return [
          `${waveform}, ${outputType}, phase ${phase}`,
          [getInputFormula(signal), getOutputFormula(signal, outputType)],
        ];
      }),
    ),
  ).toMatchSnapshot();
});

it("drops the phase term when the signal is centered", () => {
  const signal = { ...DEFAULT_SIGNAL, waveform: "square" as const };

  expect(getOutputFormula({ ...signal, phase: 0.5 }, "real")).toContain(
    "2\\pi f X",
  );
  expect(getOutputFormula(signal, "real")).not.toContain("2\\pi f X");
  expect(getOutputFormula(signal, "imaginary")).toBe(
    "\\Im(\\mathcal{F}) = 0",
  );
});

it("matches the DFT and direct sum for sinc scale and phase shift", () => {
  const dcSignal: CommittedSignal = {
    ...DEFAULT_SIGNAL,
    waveform: "sinc",
    amplitude: 1,
    frequency: 2,
    phase: 0,
  };
  const evalSinc = (signal: CommittedSignal) => (time: number) => {
    const angle = Math.PI * signal.frequency * time - signal.phase;
    return Math.abs(angle) <= 1e-12
      ? signal.amplitude
      : (signal.amplitude * Math.sin(angle)) / angle;
  };
  const dcBin = nearestBin(transformSignal(dcSignal).spectrum, 0);
  const dcDirect = directTransform(dcSignal, evalSinc(dcSignal), 0);
  const expectedDc = dcSignal.amplitude / dcSignal.frequency;

  expect(dcBin.real).toBeCloseTo(expectedDc, 2);
  expect(dcBin.modulus).toBeCloseTo(expectedDc, 2);
  expect(dcDirect.real).toBeCloseTo(expectedDc, 2);
  expect(getInputFormula(dcSignal)).toBe(
    String.raw`\textbf{x}[n] = A \cdot \text{sinc}\!\left(f_0 nT - \frac{\varphi}{\pi}\right) = A \cdot \frac{\sin(\pi f_0 nT - \varphi)}{\pi f_0 nT - \varphi}`,
  );
  expect(getOutputFormula(dcSignal, "modulus")).toBe(
    String.raw`|\mathcal{F}| = \frac{|A|}{f_0} \cdot \Pi\left(\frac{f}{f_0}\right)`,
  );
  expect(getOutputFormula(dcSignal, "real")).toBe(
    String.raw`\Re(\mathcal{F}) = \frac{A}{f_0} \cdot \Pi\left(\frac{f}{f_0}\right)`,
  );
  expect(getOutputFormula(dcSignal, "imaginary")).toBe(
    String.raw`\Im(\mathcal{F}) = 0`,
  );

  const shifted: CommittedSignal = {
    ...DEFAULT_SIGNAL,
    waveform: "sinc",
    amplitude: -1.5,
    frequency: 2,
    phase: 0.7,
  };
  const { spectrum } = transformSignal(shifted);
  expect(getOutputFormula(shifted, "real")).toBe(
    String.raw`\Re(\mathcal{F}) = \frac{A}{f_0} \cdot \Pi\left(\frac{f}{f_0}\right)\cos\left(\frac{2 f \varphi}{f_0}\right)`,
  );
  expect(getOutputFormula(shifted, "imaginary")).toBe(
    String.raw`\Im(\mathcal{F}) = -\frac{A}{f_0} \cdot \Pi\left(\frac{f}{f_0}\right)\sin\left(\frac{2 f \varphi}{f_0}\right)`,
  );

  for (const targetFrequency of [-0.5, 0, 0.25, 0.5, 1.5, -2]) {
    const bin = nearestBin(spectrum, targetFrequency);
    const f = bin.frequency;
    const direct = directTransform(shifted, evalSinc(shifted), f);
    const inBand = Math.abs(f) < shifted.frequency / 2 ? 1 : 0;
    const scale = (shifted.amplitude / shifted.frequency) * inBand;
    const shiftAngle = (2 * f * shifted.phase) / shifted.frequency;
    const expectedReal = scale * Math.cos(shiftAngle);
    const expectedImag = -scale * Math.sin(shiftAngle);
    const expectedMod = Math.abs(scale);

    expect(bin.real).toBeCloseTo(expectedReal, 1);
    expect(bin.imaginary).toBeCloseTo(expectedImag, 1);
    expect(bin.modulus).toBeCloseTo(expectedMod, 1);
    expect(direct.real).toBeCloseTo(expectedReal, 1);
    expect(direct.imaginary).toBeCloseTo(expectedImag, 1);
  }
});

it("matches the DFT and direct sum for sign on symmetric and asymmetric windows", () => {
  const symmetric: CommittedSignal = {
    ...DEFAULT_SIGNAL,
    waveform: "sign",
    start: -20,
    end: 20,
  };
  expect(getInputFormula(symmetric)).toBe(
    String.raw`\textbf{x}[n] = \frac{nT}{|nT|},\; nT \in [-b, b] \setminus \{0\}`,
  );
  expect(getOutputFormula(symmetric, "modulus")).toBe(
    String.raw`|\mathcal{F}| = \frac{1 - \cos(2\pi f b)}{\pi |f|}`,
  );
  expect(getOutputFormula(symmetric, "real")).toBe(
    String.raw`\Re(\mathcal{F}) = 0`,
  );
  expect(getOutputFormula(symmetric, "imaginary")).toBe(
    String.raw`\Im(\mathcal{F}) = -\frac{1 - \cos(2\pi f b)}{\pi f}`,
  );

  const evalSign = (time: number) =>
    Math.abs(time) <= 1e-12 ? 0 : time / Math.abs(time);
  const symSpectrum = transformSignal(symmetric).spectrum;
  for (const targetFrequency of [-0.37, 0.025, 0.05, 0.125, 0.525, 1.01]) {
    const bin = nearestBin(symSpectrum, targetFrequency);
    const f = bin.frequency;
    const direct = directTransform(symmetric, evalSign, f);
    const expectedImag =
      -(1 - Math.cos(2 * Math.PI * f * symmetric.end)) / (Math.PI * f);
    const expectedMod = Math.abs(expectedImag);

    expect(bin.real).toBeCloseTo(0, 2);
    expect(bin.imaginary).toBeCloseTo(expectedImag, 1);
    expect(bin.modulus).toBeCloseTo(expectedMod, 1);
    expect(direct.imaginary).toBeCloseTo(expectedImag, 1);
  }

  const asymmetric: CommittedSignal = {
    ...DEFAULT_SIGNAL,
    waveform: "sign",
    start: -10,
    end: 20,
  };
  expect(getInputFormula(asymmetric)).toBe(
    String.raw`\textbf{x}[n] = \frac{nT}{|nT|},\; nT \in [a, b] \setminus \{0\}`,
  );
  expect(getOutputFormula(asymmetric, "modulus")).toBe(
    String.raw`|\mathcal{F}| = \frac{\left|2 - e^{-i 2\pi f a} - e^{-i 2\pi f b}\right|}{2\pi |f|}`,
  );
  expect(getOutputFormula(asymmetric, "real")).toBe(
    String.raw`\Re(\mathcal{F}) = \frac{\sin(2\pi f b) + \sin(2\pi f a)}{2\pi f}`,
  );
  expect(getOutputFormula(asymmetric, "imaginary")).toBe(
    String.raw`\Im(\mathcal{F}) = -\frac{2 - \cos(2\pi f b) - \cos(2\pi f a)}{2\pi f}`,
  );

  const asymSpectrum = transformSignal(asymmetric).spectrum;
  const dcBin = nearestBin(asymSpectrum, 0);
  expect(dcBin.real).toBeCloseTo(asymmetric.end + asymmetric.start, 2);
  expect(dcBin.imaginary).toBeCloseTo(0, 2);

  for (const targetFrequency of [-0.37, 0.125, 0.25, 0.37, 1.13]) {
    const bin = nearestBin(asymSpectrum, targetFrequency);
    const f = bin.frequency;
    const direct = directTransform(asymmetric, evalSign, f);
    const w = 2 * Math.PI * f;
    const expectedReal =
      (Math.sin(w * asymmetric.end) + Math.sin(w * asymmetric.start)) / w;
    const expectedImag =
      -(2 - Math.cos(w * asymmetric.end) - Math.cos(w * asymmetric.start)) / w;
    const expectedMod = Math.hypot(expectedReal, expectedImag);

    expect(bin.real).toBeCloseTo(expectedReal, 1);
    expect(bin.imaginary).toBeCloseTo(expectedImag, 1);
    expect(bin.modulus).toBeCloseTo(expectedMod, 1);
    expect(direct.real).toBeCloseTo(expectedReal, 1);
    expect(direct.imaginary).toBeCloseTo(expectedImag, 1);
  }
});

it("matches the DFT and direct sum for exponential amplitude and window endpoints", () => {
  const signals: readonly CommittedSignal[] = [
    { ...DEFAULT_SIGNAL, waveform: "exp", start: -1, end: 1, amplitude: -1.5 },
    { ...DEFAULT_SIGNAL, waveform: "exp", start: -5, end: 3, amplitude: 2 },
  ];

  for (const signal of signals) {
    expect(getInputFormula(signal)).toBe(
      String.raw`\textbf{x}[n] = A \cdot e^{nT},\; nT \in [a, b]`,
    );
    expect(getOutputFormula(signal, "modulus")).toBe(
      String.raw`|\mathcal{F}| = |A| \cdot \frac{\left|e^{(1 - i 2\pi f)b} - e^{(1 - i 2\pi f)a}\right|}{\sqrt{1 + (2\pi f)^2}}`,
    );
    expect(getOutputFormula(signal, "real")).toBe(
      String.raw`\Re(\mathcal{F}) = \left.\frac{A\,e^t\bigl(\cos(2\pi f t) + 2\pi f\sin(2\pi f t)\bigr)}{1 + (2\pi f)^2}\right|_{a}^{b}`,
    );
    expect(getOutputFormula(signal, "imaginary")).toBe(
      String.raw`\Im(\mathcal{F}) = \left.\frac{A\,e^t\bigl(2\pi f\cos(2\pi f t) - \sin(2\pi f t)\bigr)}{1 + (2\pi f)^2}\right|_{a}^{b}`,
    );

    const { spectrum } = transformSignal(signal);
    const eb = Math.exp(signal.end);
    const ea = Math.exp(signal.start);

    for (const targetFrequency of [-0.5, 0, 0.25, 0.5, 1]) {
      const bin = nearestBin(spectrum, targetFrequency);
      const f = bin.frequency;
      const direct = directTransform(
        signal,
        (time) => signal.amplitude * Math.exp(time),
        f,
      );
      const w = 2 * Math.PI * f;
      const denom = 1 + w * w;
      const expectedReal =
        (signal.amplitude / denom) *
        (eb * (Math.cos(w * signal.end) + w * Math.sin(w * signal.end)) -
          ea * (Math.cos(w * signal.start) + w * Math.sin(w * signal.start)));
      const expectedImag =
        (signal.amplitude / denom) *
        (eb * (w * Math.cos(w * signal.end) - Math.sin(w * signal.end)) -
          ea * (w * Math.cos(w * signal.start) - Math.sin(w * signal.start)));
      const expectedMod = Math.hypot(expectedReal, expectedImag);
      // Endpoint Riemann sum differs from the integral by O(interval * |A| * e^end).
      const tolerance =
        Math.abs(signal.amplitude) * eb * signal.interval * 1.1;

      expect(Math.abs(bin.real - expectedReal)).toBeLessThan(tolerance);
      expect(Math.abs(bin.imaginary - expectedImag)).toBeLessThan(tolerance);
      expect(Math.abs(bin.modulus - expectedMod)).toBeLessThan(tolerance);
      expect(Math.abs(direct.modulus - expectedMod)).toBeLessThan(tolerance);
    }
  }
});

it("matches the DFT signs for phase-shifted sine and cosine", () => {
  const phase = 0.7;
  const f0 = 2;
  const peak = (waveform: "sin" | "cos", frequency: number) => {
    const { spectrum } = transformSignal({
      ...DEFAULT_SIGNAL,
      waveform,
      frequency: f0,
      phase,
    });
    return nearestBin(spectrum, frequency);
  };

  const sinPos = peak("sin", f0);
  const sinNeg = peak("sin", -f0);
  const cosPos = peak("cos", f0);
  const cosNeg = peak("cos", -f0);

  // Re{F(sin)} = (A/2)[delta(f+f0) + delta(f-f0)] sin(phi): even, > 0 at ±f0
  expect(sinPos.real).toBeGreaterThan(10);
  expect(sinNeg.real).toBeGreaterThan(10);
  expect(
    getOutputFormula({ ...DEFAULT_SIGNAL, waveform: "sin", phase }, "real"),
  ).toBe(
    String.raw`\Re(\mathcal{F}) = \frac{A}{2}[\delta (f + f_0) + \delta (f - f_0)]\sin(\varphi)`,
  );

  // Im{F(cos)} = (A/2)[delta(f-f0) - delta(f+f0)] sin(phi): odd, > 0 at +f0, < 0 at -f0
  expect(cosPos.imaginary).toBeGreaterThan(10);
  expect(cosNeg.imaginary).toBeLessThan(-10);
  expect(
    getOutputFormula(
      { ...DEFAULT_SIGNAL, waveform: "cos", phase },
      "imaginary",
    ),
  ).toBe(
    String.raw`\Im(\mathcal{F}) = \frac{A}{2}[\delta (f - f_0) - \delta (f + f_0)]\sin(\varphi)`,
  );

  // Im{F(sin)} = -(A/2)[delta(f-f0) - delta(f+f0)] cos(phi): odd, < 0 at +f0, > 0 at -f0
  expect(sinPos.imaginary).toBeLessThan(-10);
  expect(sinNeg.imaginary).toBeGreaterThan(10);
  expect(
    getOutputFormula(
      { ...DEFAULT_SIGNAL, waveform: "sin", phase },
      "imaginary",
    ),
  ).toBe(
    String.raw`\Im(\mathcal{F}) = - \frac{A}{2}[\delta (f - f_0) - \delta (f + f_0)]\cos(\varphi)`,
  );
});
