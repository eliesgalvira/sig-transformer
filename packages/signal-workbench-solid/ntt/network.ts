import {
  butterfly_network as network,
  proof_tree,
  theorems,
} from "../../../experiments/bend2-ntt/ntt8-mod17.manifest.json";
import { MODULUS } from "./transforms.js";

export interface Butterfly {
  readonly id: string;
  /** 1 to 3. The stage reads the wires of the one before it. */
  readonly stage: number;
  readonly k: number;
  /** The input indices whose transform the butterfly is part of. */
  readonly coefficients: readonly number[];
  readonly twiddle: { readonly base: number; readonly exponent: number; readonly value: number };
  readonly inputs: { readonly even: number; readonly odd: number };
  readonly outputs: {
    readonly upper: { readonly position: number; readonly law: string };
    readonly lower: { readonly position: number; readonly law: string };
  };
}

/** One step of the induction: a transform equals its butterflies. */
export interface ProofNode {
  readonly law: string;
  readonly size: number;
  readonly root: number;
  readonly coefficients: readonly number[];
  readonly hypothesis: { readonly statement: string; readonly holds: boolean };
  readonly claim: string;
  readonly steps?: readonly string[];
  readonly children?: readonly ProofNode[];
}

export const inputOrder: readonly number[] = network.input_order;
export const induction: ProofNode = proof_tree.induction;

export const stages: readonly (readonly Butterfly[])[] = network.stages.map(
  ({ stage, butterflies }) =>
    butterflies.map((butterfly) => ({ ...butterfly, stage })),
);

export const butterflies = stages.flat();

const laws = new Map(
  [...theorems.headline, ...theorems.lemmas].map(({ id, description }) => [
    id,
    description,
  ]),
);

export function describeLaw(id: string): string {
  const description = laws.get(id);
  if (description === undefined) throw new Error(`Unknown law ${id}`);
  return description;
}

/** "LAWS/dft8_eq_ntt8" is the law `dft8_eq_ntt8`, stated in LAWS.bend. */
export const lawName = (id: string) => id.slice(id.indexOf("/") + 1);

function modulo(value: number): number {
  return ((value % MODULUS) + MODULUS) % MODULUS;
}

export interface ButterflyValues {
  readonly even: number;
  readonly odd: number;
  readonly product: number;
  readonly upper: number;
  readonly lower: number;
}

export function evaluate(
  butterfly: Butterfly,
  wires: readonly number[],
): ButterflyValues {
  const even = wires[butterfly.inputs.even] ?? 0;
  const odd = wires[butterfly.inputs.odd] ?? 0;
  const product = modulo(butterfly.twiddle.value * odd);
  return {
    even,
    odd,
    product,
    upper: modulo(even + product),
    lower: modulo(even - product),
  };
}

/** The values on the eight wires before the first stage and after each one. */
export function traceWires(
  input: readonly number[],
): readonly (readonly number[])[] {
  const trace = [inputOrder.map((index) => input[index] ?? 0)];
  for (const stage of stages) {
    const before = trace.at(-1) ?? [];
    const after = [...before];
    for (const butterfly of stage) {
      const { upper, lower } = evaluate(butterfly, before);
      after[butterfly.outputs.upper.position] = upper;
      after[butterfly.outputs.lower.position] = lower;
    }
    trace.push(after);
  }
  return trace;
}

/** Whether the butterfly is one of those that `node` is about. */
export function belongsTo(butterfly: Butterfly, node: ProofNode): boolean {
  return butterfly.coefficients.join() === node.coefficients.join();
}
