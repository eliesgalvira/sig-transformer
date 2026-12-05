import { render } from "@solidjs/web";
import type { JSX } from "@solidjs/web";
import { createMemo, createSignal, For, Show } from "solid-js";
import {
  compiler,
  examples,
  invalid_root,
  theorems,
  verification,
} from "../../../experiments/bend2-ntt/ntt8-mod17.manifest.json";
import { bindTheme } from "../src/bind-theme.js";
import { Icon } from "../src/icons.jsx";
import { readWorkbench } from "../src/workbench-storage.js";
import { WorkbenchShell } from "../src/workbench-shell.jsx";
import "../src/styles.css";
import {
  belongsTo,
  butterflies,
  describeLaw,
  evaluate,
  induction,
  inputOrder,
  lawName,
  stages,
  traceWires,
  type Butterfly,
  type ProofNode,
} from "./network.js";
import { directDft, radix2Ntt } from "./transforms.js";

const listInputs = (indices: readonly number[]) =>
  indices.map((index) => `x${index}`).join(", ");

function Panel(props: {
  readonly id: string;
  readonly title: string;
  readonly class: string;
  readonly children: JSX.Element;
}): JSX.Element {
  return (
    <section
      aria-labelledby={props.id}
      class={["wb-panel relative border px-5 pt-12 pb-5 backdrop-blur-md", props.class]}
    >
      <h2
        id={props.id}
        class="wb-accent-strong absolute top-0 left-4 rounded-b-[8px] border-x border-b border-(--wb-border) bg-(--wb-accent-soft) px-2 py-1 font-bold tracking-widest uppercase"
      >
        {props.title}
      </h2>
      {props.children}
    </section>
  );
}

/** Two results side by side, with the rows where they differ marked. */
function ComparisonTable(props: {
  readonly caption: string;
  readonly first: string;
  readonly second: string;
  readonly input: readonly number[];
  readonly firstOutput: readonly number[];
  readonly secondOutput: readonly number[];
}): JSX.Element {
  return (
    // Enlarged text can need more than a phone's width.
    <div class="overflow-x-auto">
      <table class="wb-table w-full">
        <caption class="sr-only">{props.caption}</caption>
        <thead>
          <tr>
            <th scope="col">k</th>
            <th scope="col">Input</th>
            <th scope="col">{props.first}</th>
            <th scope="col">{props.second}</th>
          </tr>
        </thead>
        <tbody>
          <For each={props.input} keyed={false}>
            {(value, k) => (
              <tr
                class={{
                  "is-different": props.firstOutput[k] !== props.secondOutput[k],
                }}
              >
                <th scope="row">{k}</th>
                <td>{value()}</td>
                <td>{props.firstOutput[k]}</td>
                <td>
                  {props.secondOutput[k]}
                  <Show when={props.firstOutput[k] !== props.secondOutput[k]}>
                    <span class="sr-only"> (differs)</span>
                  </Show>
                </td>
              </tr>
            )}
          </For>
        </tbody>
      </table>
    </div>
  );
}

function Wires(props: {
  readonly stage: readonly Butterfly[];
  readonly selected: Butterfly;
}): JSX.Element {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1 8"
      preserveAspectRatio="none"
      class="absolute inset-0 size-full"
    >
      <For each={props.stage}>
        {({ id, inputs: { even, odd } }) => (
          <path
            class={["wb-wire", { "is-selected": props.selected.id === id }]}
            vector-effect="non-scaling-stroke"
            d={`M0 ${even + 0.5}H1M0 ${odd + 0.5}H1M0 ${even + 0.5}L1 ${odd + 0.5}M0 ${odd + 0.5}L1 ${even + 0.5}`}
          />
        )}
      </For>
    </svg>
  );
}

function Network(props: {
  readonly trace: readonly (readonly number[])[];
  readonly selected: Butterfly;
  readonly onSelect: (id: string) => void;
}): JSX.Element {
  const values = (column: number) => (
    <ol
      class="wb-wire-values"
      aria-label={
        column === 0 ? "Input wires" : `Wires after size ${2 ** column}`
      }
    >
      <For each={inputOrder}>
        {(index, position) => (
          <li>
            <Show when={column === 0}>
              <span class="wb-text-muted">x{index}</span>{" "}
            </Show>
            {props.trace[column]?.[position()]}
          </li>
        )}
      </For>
    </ol>
  );

  return (
    <fieldset>
      <legend class="wb-text-muted mb-4 leading-relaxed">
        Select a butterfly to see what it computes and the laws that prove it.
      </legend>
      <div class="wb-network">
        {values(0)}
        <For each={stages}>
          {(stage, index) => (
            <>
              <div class="relative">
                <Wires stage={stage} selected={props.selected} />
                <For each={stage}>
                  {(butterfly) => (
                    <label
                      class="wb-butterfly"
                      style={{
                        top: `${((butterfly.inputs.even + butterfly.inputs.odd + 1) / 16) * 100}%`,
                      }}
                    >
                      <input
                        type="radio"
                        name="butterfly"
                        value={butterfly.id}
                        checked={props.selected.id === butterfly.id}
                        // As in the other choices, the signal decides.
                        autocomplete="off"
                        class="sr-only"
                        onChange={() => {
                          props.onSelect(butterfly.id);
                        }}
                      />
                      <span class="sr-only">
                        Size {2 ** butterfly.stage} of{" "}
                        {listInputs(butterfly.coefficients)}, k = {butterfly.k},
                        twiddle{" "}
                      </span>
                      <span aria-hidden="true">×</span>
                      {butterfly.twiddle.value}
                    </label>
                  )}
                </For>
              </div>
              {values(index() + 1)}
            </>
          )}
        </For>
      </div>
    </fieldset>
  );
}

function ButterflyDetail(props: {
  readonly butterfly: Butterfly;
  readonly wires: readonly number[];
}): JSX.Element {
  const result = createMemo(() => evaluate(props.butterfly, props.wires));
  const laws = createMemo(() => [
    ...new Set([
      props.butterfly.outputs.upper.law,
      props.butterfly.outputs.lower.law,
    ]),
  ]);

  return (
    <div class="mt-6 border-t border-(--wb-border-soft) pt-5 leading-relaxed">
      <h3 class="wb-title font-bold tracking-widest uppercase">
        Size {2 ** props.butterfly.stage}, k = {props.butterfly.k}
      </h3>
      <p class="wb-text-muted mt-1">
        Part of the transform of {listInputs(props.butterfly.coefficients)}.
        All values are modulo 17.
      </p>
      <div class="mt-4 grid gap-5 sm:grid-cols-2">
        <dl class="wb-definitions">
          <dt>E, O</dt>
          <dd>
            {result().even}, {result().odd}
          </dd>
          <dt>
            ω<sup>k</sup>
          </dt>
          <dd>
            {props.butterfly.twiddle.base}
            <sup>{props.butterfly.twiddle.exponent}</sup> ={" "}
            {props.butterfly.twiddle.value}
          </dd>
          <dt>
            ω<sup>k</sup>O
          </dt>
          <dd>
            {props.butterfly.twiddle.value} · {result().odd} ={" "}
            {result().product}
          </dd>
          <dt>
            E + ω<sup>k</sup>O
          </dt>
          <dd>{result().upper}</dd>
          <dt>
            E − ω<sup>k</sup>O
          </dt>
          <dd>{result().lower}</dd>
        </dl>
        <ul role="list" class="flex flex-col gap-3">
          <For each={laws()}>
            {(law) => (
              <li>
                <code class="wb-accent font-bold">{lawName(law)}</code>
                <p class="wb-text-muted">{describeLaw(law)}</p>
              </li>
            )}
          </For>
        </ul>
      </div>
    </div>
  );
}

/** The same shape as the network: each node proves one of its blocks. */
function ProofStep(props: {
  readonly node: ProofNode;
  readonly selected: Butterfly;
}): JSX.Element {
  return (
    <li
      class="wb-proof-step"
      aria-current={belongsTo(props.selected, props.node) ? "true" : undefined}
    >
      <details open>
        <summary>
          <code class="font-bold">{lawName(props.node.law)}</code>{" "}
          <span class="wb-text-muted">
            for {listInputs(props.node.coefficients)}
          </span>
        </summary>
        <div class="wb-proof-body">
          <p>
            The direct DFT equals the size-{props.node.size} network, because{" "}
            {props.node.hypothesis.statement}, which is −1.
          </p>
          <Show when={props.node.steps}>
            {(steps) => (
              <p class="wb-text-muted">
                By <code>{steps().map(lawName).join(", ")}</code> and the two
                halves:
              </p>
            )}
          </Show>
          <Show when={props.node.children}>
            {(children) => (
              <ul role="list">
                <For each={children()}>
                  {(child) => (
                    <ProofStep node={child} selected={props.selected} />
                  )}
                </For>
              </ul>
            )}
          </Show>
        </div>
      </details>
    </li>
  );
}

function InvalidRoot(): JSX.Element {
  const { omega, failed_hypothesis, counterexample, not_injective } =
    invalid_root;

  return (
    <>
      <p>
        With ω = {omega} as the root for length 8, the proof stops at its
        hypothesis: {failed_hypothesis.lhs} is {failed_hypothesis.computed} and
        has to be {failed_hypothesis.required}. The network can then give a
        wrong answer, as it does for this input, which is also proved.
      </p>
      <ComparisonTable
        caption={`The direct DFT and the network with the invalid root ${omega}`}
        first="Direct DFT"
        second="Network"
        input={counterexample.input}
        firstOutput={counterexample.direct_dft}
        secondOutput={counterexample.butterfly_network}
      />
      <ul role="list" class="flex flex-col gap-3">
        <For
          each={[failed_hypothesis.law, counterexample.law, not_injective.law]}
        >
          {(law) => (
            <li>
              <code class="wb-accent font-bold">{lawName(law)}</code>
              <p class="wb-text-muted">{describeLaw(law)}</p>
            </li>
          )}
        </For>
      </ul>
    </>
  );
}

const pilotTheorem = theorems.headline.find(
  ({ id }) => id === "LAWS/dft8_eq_ntt8",
);

function Pilot(): JSX.Element {
  const [theme, setTheme] = createSignal(readWorkbench().theme);
  const changeTheme = bindTheme(theme, setTheme);
  const [exampleIndex, setExampleIndex] = createSignal(0);
  const [butterflyId, setButterflyId] = createSignal(butterflies[0]?.id);

  const example = createMemo(() => {
    const selected = examples[exampleIndex()];
    if (selected === undefined) throw new RangeError("No such example");
    return selected;
  });
  const butterfly = createMemo(() => {
    const selected = butterflies.find(({ id }) => id === butterflyId());
    if (selected === undefined) throw new RangeError("No such butterfly");
    return selected;
  });
  const direct = createMemo(() => directDft(example().input));
  const fast = createMemo(() => radix2Ntt(example().input));
  const trace = createMemo(() => traceWires(example().input));

  return (
    <WorkbenchShell
      page="/ntt/"
      title="Exact NTT"
      subtitle="// length 8, modulo 17, proved in Bend 2"
      theme={theme()}
      onThemeChange={changeTheme}
      footer={
        <p>
          Proved and compiled with{" "}
          <a
            href={compiler.repository}
            target="_blank"
            rel="noopener noreferrer"
            class="wb-accent-strong wb-focus-ring underline underline-offset-4"
          >
            Bend {compiler.version}
          </a>
        </p>
      }
    >
      <div class="grid grid-cols-1 items-start gap-6 font-mono text-xs leading-relaxed md:grid-cols-12">
        <Panel
          id="vector-title"
          title="Input vector"
          class="flex flex-col gap-4 md:col-span-5 lg:col-span-4"
        >
          <div class="flex flex-col gap-2">
            <label
              for="example"
              class="wb-text-muted font-bold tracking-widest"
            >
              Example:
            </label>
            <select
              id="example"
              autocomplete="off"
              aria-describedby="example-description"
              class="wb-control h-8 w-full border px-2 text-xs tracking-[0.12em]"
              onChange={(event) => {
                setExampleIndex(event.currentTarget.selectedIndex);
              }}
            >
              <For each={examples}>
                {({ name }) => <option>{name}</option>}
              </For>
            </select>
            <p id="example-description" class="wb-text-muted">
              {example().description}
            </p>
          </div>
          <ComparisonTable
            caption="The two transforms of the input, run in this page"
            first="Direct DFT"
            second="Radix-2"
            input={example().input}
            firstOutput={direct()}
            secondOutput={fast()}
          />
          <div class="wb-notice">
            <Icon name="check" class="size-4" />
            <h3 class="font-bold tracking-widest uppercase">
              Equal on every vector
            </h3>
            <p class="wb-text-muted col-start-2 mt-1.5 leading-relaxed">
              {pilotTheorem?.reading}
            </p>
          </div>
        </Panel>

        <Panel
          id="network-title"
          title="Butterfly network"
          class="md:col-span-7 lg:col-span-8"
        >
          <Network
            trace={trace()}
            selected={butterfly()}
            onSelect={setButterflyId}
          />
          <ButterflyDetail
            butterfly={butterfly()}
            wires={trace()[butterfly().stage - 1] ?? []}
          />
        </Panel>

        <Panel
          id="proof-title"
          title="Proof by induction"
          class="md:col-span-7"
        >
          <ul role="list">
            <ProofStep node={induction} selected={butterfly()} />
          </ul>
          <p class="wb-text-muted mt-5 border-t border-(--wb-border-soft) pt-4">
            <For each={[verification.check_only, verification.verdict]}>
              {(check) => (
                <span class="mt-2 block first:mt-0">
                  <code class="font-bold">{check.command}</code> {check.status}.{" "}
                  {check.meaning}
                </span>
              )}
            </For>
          </p>
        </Panel>

        <Panel
          id="invalid-title"
          title="A root that fails"
          class="flex flex-col gap-4 md:col-span-5"
        >
          <InvalidRoot />
        </Panel>
      </div>
    </WorkbenchShell>
  );
}

const root = document.getElementById("app");
if (root === null) throw new Error("ntt/index.html has no #app");
render(() => <Pilot />, root);
