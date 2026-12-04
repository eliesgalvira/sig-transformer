import { render } from "@solidjs/web";
import { createSignal, createMemo, For } from "solid-js";
import manifest from "../../../experiments/bend2-ntt/ntt8-mod17.manifest.json";
import bend from "../../../experiments/bend2-ntt/dist/ntt8_mod17.mjs";

function transform(input, run) {
  const vector = { $: "V8" };
  if (input.length !== 8) throw new RangeError("Expected eight coefficients");
  for (const [i, value] of input.entries()) {
    if (!Number.isInteger(value) || value < 0 || value > 16)
      throw new RangeError("Expected a residue between 0 and 16");
    vector[`x${i}`] = value;
  }
  const output = run(vector);
  return input.map((_, i) => output[`x${i}`]).join(", ");
}

function Proof(props) {
  return <li>{props.node.claim}
    <ul><For each={props.node.children}>{child => <Proof node={child} />}</For></ul>
  </li>;
}

function Pilot() {
  const [index, select] = createSignal(0);
  const input = createMemo(() => manifest.examples[index()].input);
  return <>
    <h1>Length-8 NTT modulo 17</h1>
    <label>Example <select onChange={event => select(event.currentTarget.selectedIndex)}>
      <For each={manifest.examples}>{example => <option>{example.name}</option>}</For>
    </select></label>
    <dl><dt>Input</dt><dd>{input().join(", ")}</dd>
      <dt>Direct DFT</dt><dd>{transform(input(), bend.dft8)}</dd>
      <dt>Radix-2 NTT</dt><dd>{transform(input(), bend.ntt8)}</dd></dl>
    <h2>Proof by induction</h2><ul><Proof node={manifest.proof_tree.induction} /></ul>
  </>;
}

render(() => <Pilot />, document.getElementById("pilot"));
