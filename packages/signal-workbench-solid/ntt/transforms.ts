import bend, { type V8 } from "../../../experiments/bend2-ntt/dist/ntt8_mod17.mjs";

export const MODULUS = 17;

type Transform = (input: readonly number[]) => readonly number[];

/**
 * Wraps a compiled Bend function over arrays. The compiled code loops forever
 * on anything that is not a natural number, so the input is checked first.
 */
function wrap(run: (input: V8) => V8): Transform {
  return (input) => {
    const [x0, x1, x2, x3, x4, x5, x6, x7, ...rest] = input.map((value) => {
      if (!Number.isInteger(value) || value < 0 || value >= MODULUS) {
        throw new RangeError("Expected a residue between 0 and 16.");
      }
      return value;
    });
    if (
      x0 === undefined || x1 === undefined || x2 === undefined ||
      x3 === undefined || x4 === undefined || x5 === undefined ||
      x6 === undefined || x7 === undefined || rest.length > 0
    ) {
      throw new RangeError("Expected eight coefficients.");
    }
    const output = run({ $: "V8", x0, x1, x2, x3, x4, x5, x6, x7 });
    return [
      output.x0, output.x1, output.x2, output.x3,
      output.x4, output.x5, output.x6, output.x7,
    ];
  };
}

/** X_k = Σ_j x_j ω^(jk), each output on its own. */
export const directDft = wrap(bend.dft8);

/** The radix-2 butterfly network, proved equal to `directDft`. */
export const radix2Ntt = wrap(bend.ntt8);
