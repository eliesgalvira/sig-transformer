import katex from "katex";
import { describe, expect, it } from "vitest";
import {
  getInputFormula,
  getOutputFormula,
  selectInputFormula,
  selectOutputFormula,
} from "../../src/formulas.js";
import { renderFormula } from "../../src/katex-formula.jsx";
import { DEFAULT_SIGNAL, WAVEFORMS } from "../../src/signal.js";
import { OUTPUT_TYPES, transformSignal } from "../../src/transform.js";

const cases = WAVEFORMS.flatMap((waveform) =>
  OUTPUT_TYPES.flatMap((outputType) =>
    [0, 0.5, -2].map((phase) => ({ waveform, outputType, phase })),
  ),
);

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

    it("is valid KaTeX without strict-mode warnings", () => {
      for (const latex of [input, output]) {
        const html = katex.renderToString(latex, {
          throwOnError: true,
          strict: "error",
        });
        expect(html).toContain('class="katex"');
        expect(html).not.toContain("katex-error");
      }
    });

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

it("are the formulas that were checked against the first app", () => {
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

it("writes the parameters that the formulas name by value", () => {
  const signal = {
    ...DEFAULT_SIGNAL,
    waveform: "exp" as const,
    amplitude: -1.5,
    end: 12.5,
  };

  expect(getInputFormula(signal)).toContain("-1.5");
  expect(getOutputFormula(signal, "modulus")).toContain("e^{12.5}");
});

it("pre-renders exponential formulas across positive, negative and scientific numbers", () => {
  for (const value of [1, 0, -0, 12.5, -1.5, -100, 1e-7, -2.5e-8]) {
    const signal = {
      ...DEFAULT_SIGNAL,
      waveform: "exp" as const,
      amplitude: value,
      end: value,
    };
    expect(renderFormula(selectInputFormula(signal))).toBe(
      katex.renderToString(getInputFormula(signal), {
        throwOnError: true,
        strict: "error",
      }),
    );
    expect(renderFormula(selectOutputFormula(signal, "modulus"))).toBe(
      katex.renderToString(getOutputFormula(signal, "modulus"), {
        throwOnError: true,
        strict: "error",
      }),
    );
  }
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
    return spectrum.reduce((best, bin) =>
      Math.abs(bin.frequency - frequency) <
      Math.abs(best.frequency - frequency)
        ? bin
        : best,
    );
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
