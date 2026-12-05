import { describe, expect, it } from "vitest";
import {
  examples,
  invalid_root,
  property_checks,
} from "../../../../experiments/bend2-ntt/ntt8-mod17.manifest.json";
import {
  belongsTo,
  butterflies,
  describeLaw,
  induction,
  traceWires,
  type ProofNode,
} from "../../ntt/network.js";
import { directDft, radix2Ntt } from "../../ntt/transforms.js";

describe.each(examples)("$name", (example) => {
  it("gives the proved result from both compiled transforms", () => {
    expect(directDft(example.input)).toEqual(example.direct_dft);
    expect(radix2Ntt(example.input)).toEqual(example.radix2_ntt);
  });

  it("has the wire values that the manifest records", () => {
    expect(traceWires(example.input).slice(1)).toEqual([
      example.stages.after_stage_1,
      example.stages.after_stage_2,
      example.stages.after_stage_3,
    ]);
  });
});

it.each([
  ["too short", [1, 2, 3]],
  ["too long", Array<number>(9).fill(0)],
  ["sparse", Array<number>(8)],
  ["out of range", [17, 0, 0, 0, 0, 0, 0, 0]],
  ["negative", [-1, 0, 0, 0, 0, 0, 0, 0]],
  ["fractional", [0.5, 0, 0, 0, 0, 0, 0, 0]],
  ["not a number", [Number.NaN, 0, 0, 0, 0, 0, 0, 0]],
])("refuses an input that is %s", (_, input) => {
  expect(() => directDft(input)).toThrow(RangeError);
  expect(() => radix2Ntt(input)).toThrow(RangeError);
});

it("pairs every block of the network with one step of the induction", () => {
  const steps: ProofNode[] = [];
  const collect = (node: ProofNode) => {
    steps.push(node);
    node.children?.forEach(collect);
  };
  collect(induction);

  expect(steps).toHaveLength(7);
  for (const butterfly of butterflies) {
    expect(steps.filter((step) => belongsTo(butterfly, step))).toHaveLength(1);
  }
  for (const step of steps) {
    const own = butterflies.filter((butterfly) => belongsTo(butterfly, step));
    expect(own).toHaveLength(step.size / 2);
    expect(describeLaw(step.law)).not.toBe("");
    step.steps?.map(describeLaw);
  }
});

it("describes the law behind every output", () => {
  for (const { outputs } of butterflies) {
    expect(describeLaw(outputs.upper.law)).not.toBe("");
    expect(describeLaw(outputs.lower.law)).not.toBe("");
  }
});

it("shows a counterexample that the valid root does not have", () => {
  const { input, direct_dft, butterfly_network } = invalid_root.counterexample;

  expect(direct_dft).not.toEqual(butterfly_network);
  expect(directDft(input)).toEqual(radix2Ntt(input));
  expect(property_checks.valid_roots).not.toContain(invalid_root.omega);
});
