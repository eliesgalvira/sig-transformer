import katex from "katex";
import { describe, expect, it } from "vitest";
import { getInputFormula, getOutputFormula } from "../../src/formulas.js";
import { DEFAULT_SIGNAL, WAVEFORMS } from "../../src/signal.js";
import { OUTPUT_TYPES } from "../../src/transform.js";
import { reference } from "./reference.js";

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

    it("matches the current app", () => {
      expect({ input, output }).toEqual(reference.formulas(signal, outputType));
    });
  },
);
