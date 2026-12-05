import katex from "katex";
import { describe, expect, it } from "vitest";
import { getInputFormula, getOutputFormula } from "../../src/formulas.js";
import { DEFAULT_SIGNAL, WAVEFORMS } from "../../src/signal.js";
import { OUTPUT_TYPES } from "../../src/transform.js";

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
  },
);

it("are the formulas that were checked against the first app", () => {
  expect(
    Object.fromEntries(
      cases.map(({ waveform, outputType, phase }) => {
        const signal = { ...DEFAULT_SIGNAL, waveform, phase, amplitude: -1.5, end: 12.5 };
        return [
          `${waveform}, ${outputType}, phase ${phase}`,
          [getInputFormula(signal), getOutputFormula(signal, outputType)],
        ];
      }),
    ),
  ).toMatchSnapshot();
});

it("writes the parameters that the formulas name by value", () => {
  const signal = { ...DEFAULT_SIGNAL, waveform: "exp" as const, amplitude: -1.5, end: 12.5 };

  expect(getInputFormula(signal)).toContain("-1.5");
  expect(getOutputFormula(signal, "modulus")).toContain("e^{12.5}");
});

it("drops the phase term when the signal is centered", () => {
  const signal = { ...DEFAULT_SIGNAL, waveform: "square" as const };

  expect(getOutputFormula({ ...signal, phase: 0.5 }, "real")).toContain("2\\pi f X");
  expect(getOutputFormula(signal, "real")).not.toContain("2\\pi f X");
  expect(getOutputFormula(signal, "imaginary")).toBe("\\Im(\\mathcal{F}) = 0");
});
