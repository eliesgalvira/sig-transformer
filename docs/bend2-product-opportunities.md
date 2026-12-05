# Bend 2 opportunities for Signal Workbench

_Snapshot: 2026-12-04, tested with Bend 2.0.39. Replaces the research snapshot of 2026-09-01._

## Recommendation

Use Bend 2 at build time, for exact proofs about finite transforms. Do not use it to replace the current FFT.

The first exhibit now exists as a pilot in [`experiments/bend2-ntt/`](../experiments/bend2-ntt/README.md). It defines a length-8 transform over the integers modulo 17 twice, as a direct DFT and as a radix-2 butterfly network, and proves in Bend 2 that the two agree on every input. The proven code compiles to a JavaScript module, and a script exports a JSON manifest with the theorems, the butterfly network and verified examples. The whole round trip runs in about two seconds on the pilot machine.

That settles the question the earlier snapshot left open. Bend 2 earns a place when the product becomes a **proof-carrying Fourier laboratory**: each experiment shows a numerical result, the exact law behind it, a machine-checked proof, and a counterexample when the law was stated too broadly. Signal Workbench caps the transform at 16,384 samples and its browser FFT already handles that, so speed is not the argument.

The earlier snapshot proposed animating one object as three structures. Two of them are now backed by a real artifact, and the third has moved:

1. **The FFT butterfly.** In the manifest as `butterfly_network`.
2. **The induction tree of the correctness proof.** In the manifest as `proof_tree.induction`, with the same shape as the network.
3. **The runtime's shared reduction graph.** Not available from Bend 2, which does not run on an interaction-net runtime. It belongs to HVM4, and the pilot covers it separately with an HVM4 specification and a reference reducer (Variant 3 below).

## What the September snapshot got wrong

The snapshot was written before the release and assumed Bend 2 would be a front end for HVM4. It is not.

| Assumed in September | What Bend 2.0.39 is |
| --- | --- |
| The Bend 2 repository is empty and unlicensed | [`bendlang/bend`](https://github.com/bendlang/bend), Apache-2.0, with a released binary. First noted at 2.0.28; tested here at 2.0.39; 2.0.40 is already out |
| Bend 2 runs on HVM4 | It runs on **BendRT**, its own runtime. The compiler emits one C file that serves as both the CPU program and the GPU kernel |
| Superpositions may be exposed at the language level | There are **no user-level superpositions** and no duplication labels. Sharing is by reference counting of `Data` values |
| SupGen or holes may synthesize programs | There is **no SupGen**. `?name` prints the goal and `?TODO` leaves it open; nothing is synthesized |
| Parallelism carries over to the browser | The JavaScript target is **single-threaded**: "The JavaScript target ignores all that and just runs sequentially" |
| Floating-point laws might be provable | `F32` is **axiomatic**. Its operations are declared as laws with no body, so the checker cannot compute with them |
| No browser target exists | `bend x.bend -o x.mjs` emits an ES module, and `bend page.html -o dir` bundles a page that imports `.bend` files |
| Reduction traces could feed a telescope | Bend 2 has no reduction trace. There is no `-D` and no statistics flag |

The `F32` row is the reason the pilot uses a finite field. With `F32`, this does not check:

```
law f32_add:
  {F32.add(1.0, 2.0) == 3.0 : F32}
```

Bend answers `expected: F32.add(1.0, 2.0)`, `observed: 3.0`. Over Z_17 equality means equality: there is no tolerance and no argument about rounding.

## What can be verified today

### Bend 2

Everything in this section was run on Bend 2.0.39.

- **Proofs.** A proposition is a type and a proof is a def of that type. There are no tactics. The checker accepted the pilot's 55 laws in 0.3 seconds.
- **A second, proven check.** `--verdict` rechecks a file with BendTT, a small kernel written in Lean with a proof that it accepts no def of type `Empty`. The pilot passes it.
- **Targets.** Native binaries through clang 14 or newer, C source, a JavaScript program, an ES module of the non-IO defs, and a bundled web page. GPU execution needs Metal, or CUDA 12 or 13.
- **Numbers.** `Nat` is unary for the checker and a JavaScript number at run time. `U32` is a 32-bit word that wraps, and the checker computes with it. `F32` is opaque to the checker.

### HVM4

[HVM4](https://github.com/HigherOrderCO/HVM4) is still marked pre-launch. It has no license file, and its last push was on 2026-05-30. It is a C runtime for the Interaction Calculus with a command-line interface: `-s` prints statistics, `-D` prints each reduction, `-C` collapses superpositions. Its documented terms include labelled superpositions and duplications; equal labels annihilate and different labels commute. See the [Interaction Calculus note](https://github.com/HigherOrderCO/HVM4/blob/main/docs/theory/interaction_calculus.md), the [core grammar](https://github.com/HigherOrderCO/HVM4/blob/main/docs/hvm/core.md) and the [interaction rules](https://github.com/HigherOrderCO/HVM4/tree/main/docs/hvm/interactions).

HVM4 is a separate project from Bend 2. Nothing in Bend 2.0.39 targets it.

### The app

The current computation is synchronous, floating-point, and small enough to stay in the browser. It samples the built-in waveforms, zero-pads to a power of two, computes one FFT, and derives real, imaginary and magnitude views in [`transform.ts`](../packages/signal-workbench-solid/src/transform.ts). Validation limits the padded size to 16,384 in [`signal.ts`](../packages/signal-workbench-solid/src/signal.ts).

## The pilot

Full details are in the [experiment README](../experiments/bend2-ntt/README.md). In short:

| | |
| --- | --- |
| Setting | Z_17, N = 8, ω = 2, with powers 1, 2, 4, 8, 16, 15, 13, 9 |
| Specification | `dft8`: X_k = Σ_j x_j ω^(jk) |
| Algorithm | `ntt8`: recursive radix-2 Cooley–Tukey |
| Pilot theorem | `dft8(v) == ntt8(v)` for every length-8 vector |
| General theorem | the same for every root with w⁴ = −1, at sizes 2, 4 and 8 |
| Invalid root | for w = 4: the hypothesis is false, the algorithms disagree, the transform is not invertible. All proved |
| Checks | `--check-only` passes; `--verdict` passes; four false or open claims are rejected |
| JavaScript | the compiled module equals an independent oracle on 8,144 vectors |
| Not proved | the inverse round trip, which is tested only |

Artifacts:

- [`ntt8_mod17.bend`](../experiments/bend2-ntt/ntt8_mod17.bend), [`LAWS.bend`](../experiments/bend2-ntt/LAWS.bend), [`FIELD.bend`](../experiments/bend2-ntt/FIELD.bend), [`PROOF.bend`](../experiments/bend2-ntt/PROOF.bend): code, claims, lemmas, proofs.
- [`dist/ntt8_mod17.mjs`](../experiments/bend2-ntt/dist/ntt8_mod17.mjs): the compiled module.
- [`ntt8-mod17.manifest.json`](../experiments/bend2-ntt/ntt8-mod17.manifest.json) and its [schema](../experiments/bend2-ntt/ntt8-mod17.manifest.schema.json).
- [`verify-and-export.mjs`](../experiments/bend2-ntt/verify-and-export.mjs): the gate.
- [`variant3-taelin-superposition.hvm`](../experiments/bend2-ntt/variant3-taelin-superposition.hvm) and [`ic-reduction-compare.mjs`](../experiments/bend2-ntt/ic-reduction-compare.mjs): the superposition variant and its reference reducer.

## Product ideas

### The butterfly that proves itself

**Status: on the site, at `/ntt/`.** The vector is chosen from the eight examples; typing one is still to come.

The user chooses a length-8 vector. The app shows the direct DFT and the radix-2 NTT producing the same output. Clicking a butterfly opens the lemma that justifies it. Collapsing all butterflies reveals the global theorem.

The manifest already carries what this needs. Each of the 12 butterflies names its inputs, its twiddle, the point its output evaluates at, and the law that proves each output: `butterfly8_upper` for X_k = E_k + ω^k O_k and `butterfly8_lower` for X_(k+4) = E_k − ω^k O_k. Eight example vectors come with the wire values after every stage.

The second mode, an invalid root, is also real. With w = 4 the proof stops at one obligation, w⁴ = −1, and Bend reports `expected: 1n, observed: 16n`. The pilot proves the failure rather than only observing it: `bad_root_half_turn`, `bad_root_counterexample` and `bad_root_not_injective`.

Odd lengths are not covered. The pilot's vectors are fixed-size types, so an odd length is a type error, not a failed proof.

### A Fourier law switchboard

Turn the familiar identities into live, falsifiable experiments: linearity, time reversal, circular shift, modulation, circular convolution, Parseval, inversion, periodicity.

Each switch states its assumptions, as the pilot's general theorem does with its hypothesis `h`. Change an assumption and the proof either goes through or stops at a named obligation.

What the pilot teaches about cost: every law needs its algebra written by hand, one rewrite at a time. [`FIELD.bend`](../experiments/bend2-ntt/FIELD.bend) is the reusable part: the semiring laws of `Nat`, reduction modulo 17, and the field laws. Linearity and inversion are the natural next two. Conjugate symmetry is left out: Z_17 has no complex conjugation.

### The aliasing quotient

Let the user drag two frequencies and see that frequencies separated by a multiple of the sample rate give the same samples.

The exact finite statement is within reach: ω^(k+N) = ω^k follows from ω^N = 1 and the pilot's `pow_add`. Continuous-time Nyquist statements stay out of scope. They would need real analysis, and `F32` cannot carry a proof.

### Proof-carrying signal pipelines

Let users compose shift, scale, modulate, convolve, pad, decimate and transform. Every operation contributes a theorem, and the pipeline view combines them.

Some compositions should refuse to certify. The pilot shows the mechanism: a law takes a hypothesis, and a pipeline that cannot supply it has a concrete open obligation. Bend's `?name` prints such a goal with its context.

### An algorithm zoo with one specification

**Status: three variants, two of them proved.**

Implement several algorithms against one exact specification. The checker establishes equivalence, and the app compares costs.

| | Variant 1: direct DFT | Variant 2: radix-2 Cooley–Tukey | Variant 3: superposition FFT |
| --- | --- | --- | --- |
| Idea | every output on its own | butterflies share ω^k·O_k between two outputs | one evaluation of p(x) = even(x²) + x·odd(x²) on a superposition of all roots |
| Textbook field multiplications at N = 8 | N² = 64 | (N/2) log₂ N = 12 | N log₂ N = 24 |
| Measured field multiplications in compiled Bend | 316 | 30 | — |
| In Bend 2 | `dft8`, the specification | `ntt8`, **proved equal** to `dft8` for every input | not expressible: no superpositions |
| Compiled to JavaScript | yes | yes | no |
| In HVM4 | `@v1` | `@v2` | `@v3`, `@v3_inline` |
| Evidence | Bend proof, JavaScript oracle | Bend proof, JavaScript oracle | oracle agreement on a reference reducer |

The line between the two systems matters, so here it is plainly.

**Proved and compiled today, in Bend 2 on BendRT:** Variants 1 and 2 and the theorem that they are equal. The proof is checked by Bend and rechecked by the Lean-proven kernel. The JavaScript that runs is compiled from the same definitions the theorem is about.

**Demonstrated for HVM4, not in Bend 2:** Variant 3. It is written in HVM4 syntax and executed by a small reference reducer that implements HVM4's documented interaction rules. It returns the same eight numbers as the oracle on 308 vectors. It carries no proof, and no native HVM4 run was made: `hvm4` is not installed here, and every count is labelled `"runtime": "reference-ic-evaluator"`, `"hvm4_native_available": false`. The `.hvm` file is ready to run with `hvm … -s` once HVM4 is built.

Variant 3 follows an idea from Victor Taelin (project brief, citing a post dated 2026-12-02). We could not retrieve his code, so the construction is ours. Its lesson is sharper than "superpositions give an FFT for free":

- Writing `x * x` on a superposed x shares nothing. HVM4 turns `&A{r, −r} * &A{r, −r}` into `&A{r², r²}`, which still carries the label A, and no rule merges equal branches. The control program does this and needs 80 multiplications, more than direct evaluation.
- The sharing appears when the squares carry one label fewer per level. Level by level the roots are `&A{…}` with 8 branches, then x² with labels B and C only, then x⁴ with C only. The recursive calls then run on half the branches, and one multiplication per branch fans the results back out.
- The count is N log₂ N multiplications, twice Cooley–Tukey's. A butterfly reuses one product for both signs; the superposition multiplies each signed root separately.

Counts on the reference reducer:

| Program | Multiplications | All arithmetic | Interactions |
| --- | ---: | ---: | ---: |
| Variant 1: direct (Horner at each root) | 64 | 192 | 712 |
| Variant 2: Cooley–Tukey | 12 | 84 | 480 |
| Variant 3: tower supplied | 24 | 72 | 296 |
| Variant 3: tower computed inline | 32 | 88 | 331 |
| Control: squares as `x * x` | 80 | 216 | 916 |

These counts assume lazy evaluation. The superposition totals exclude readout into the list representation used by the first two programs. Interaction totals depend on the encoding and on this reducer, so they are not HVM4 statistics.

Do not add algorithms for their own sake. A mixed-radix variant or Bluestein belongs here only when it teaches a different decomposition.

### Spectral twins and phase-retrieval traps

Search a finite space of short integer signals for distinct inputs with the same magnitude spectrum.

The earlier snapshot tied this to HVM4 superpositions. Bend 2 has none, so in Bend 2 this is an ordinary bounded search: parallel in a native build, sequential in JavaScript. Once found, a twin is a small theorem with witnesses. The pilot has one of that form: `bad_root_not_injective` states with `exs` that two different vectors share a spectrum, and its proof supplies them.

A superposition-driven search remains an HVM4 experiment, separate from the Bend proofs.

### A conjecture and counterexample bench

Give users a constrained equation builder. The system runs a bounded search over short finite-field signals. A counterexample appears on the charts; claims that survive can graduate to a proof exercise.

Bend 2 supports the states directly. A disproof is a law with an `exs` witness and a disequality. An open claim is a law with no def, and the checker counts those. Bounded search is still not proof, and the UI must keep four states apart: disproved, survived search, open, proved.

### Fixed-point transforms with proved bounds

Add integer and fixed-point FFTs, and prove that each butterfly cannot overflow.

This is harder than it looked. `U32` wraps and computes in the checker, but Base proves only one fact about it, `U32.add_comm`, and its values are 32-bit words built from `Bool`s. Proofs about `U32` arithmetic are proofs about adders. The practical route is the pilot's: compute on `Nat`, prove bounds on `Nat`, and treat the machine word as an implementation detail to be justified separately.

### A reduction telescope

Scrub through application, duplication, superposition and erasure steps while the matching butterfly stays highlighted.

**This is an HVM4 feature, not a Bend 2 one.** BendRT compiles to a flat state machine and exposes no reductions. The telescope's subject is therefore Variant 3, and the pilot has a first version of its data:

- The reference reducer counts every interaction by rule. Variant 3 takes 24 annihilations, 20 commutations and 72 arithmetic steps.
- The root tower is exported level by level, with labels, pairs and squares, in the manifest under `variant3.root_tower`.
- The most instructive picture is the contrast with the control: same evaluator, same input, 916 interactions instead of 296, because one label was not dropped.

A durable feature needs native HVM4 and a documented trace format. Raw `-D` output is a debugging aid. The reference reducer is small and could emit a trace today. That is enough for a prototype, and honest only if labelled as a reference.

### Synthesize the missing transform

**Dropped for Bend 2.** There is no SupGen and no synthesis from holes. If this returns, it returns as an HVM4 experiment.

## Integration choices

### First shape: proofs at build time

**This is the shape the pilot uses, and it works.**

Bend sources live in the repository. One command checks the proofs, compiles the module, tests it and writes the manifest:

```sh
node experiments/bend2-ntt/verify-and-export.mjs --check
```

The standalone check fails when a proof fails. The application build and CI do not invoke it. So does a stale manifest or a compiled module that differs from a fresh compilation. The browser never runs the checker and never sees Bend source.

Three practical points:

- **Pin the compiler.** The manifest records the Bend version, and a different release shows up as drift.
- **Commit the compiled module.** The app can then import it without Bend installed.
- **Validate at the boundary.** The compiled module checks `Nat` arguments but not `Nat`s inside a constructor. A non-integer field of a vector makes the compiled code loop forever.

### Second shape: a bounded proof worker

Interactive counterexample searches need a process boundary. Expose named experiments and validated parameters; do not accept source code. Run each job with memory and time limits, and record the compiler version with every artifact.

This is not planned. The site is static and has no server, and a worker would be a separate service.

### Browser execution

The earlier snapshot said to wait for an official target. There is one now, for compiled code:

- `bend x.bend -o x.mjs` emits an ES module of the non-IO defs. The pilot's is 13 KB.
- `bend page.html -o dir` bundles a page that imports `.bend` files. The pilot's module came out as a 4 KB script.

Its limits:

- It runs on one thread.
- There is no cancellation. A call is an ordinary synchronous function call.
- The checker does not run in the browser. `bend` is an 83 MB native binary.

So the browser can run proven code. It cannot check proofs, and it does not need to.

## Release-day audit

The September snapshot listed these questions. The answers come from Bend 2.0.39 and its bundled guide.

**What license covers Bend 2, HVM4, generated C and generated GPU code?**
Bend 2 is Apache-2.0. The guide does not state a separate license for generated code. HVM4 has no license file. Packages published to BendHub are public and permanent, and MIT-0 unless they ship a `LICENSE`.

**Which numeric types exist, and how do overflow and floating point behave?**
`Nat`, `U32` and `F32`. `Nat` is unbounded for the checker; in JavaScript it is a number, and the runtime rejects values past 2⁴⁸ − 1. `U32` wraps: the checker proves `U32.add(4294967295, 1) == 0` by computation. `F32` is axiomatic.

**What proposition, equality, induction, totality and termination constructs type-check?**
The pilot uses all of the following.

| Construct | Form | Used for |
| --- | --- | --- |
| Law and proof | `law name:` with a def of the same name | every lemma |
| Universal binder | `for +x: T` | every law |
| Hypothesis | `for h: {a == b : T}` | w⁴ = −1 |
| Existential | `exs v: T`, proved by a pair | counterexamples |
| Equality | `{a == b : T}`, closed by `{==}` when both sides compute alike | every law |
| Rewrite | `%e : P`, with `_` marking the term to replace | every algebraic step |
| Disequality | `{a != b : T}`, a function to `Empty` | the invalid root |
| Conjunction | `A & B` | `bad_root_not_injective` |
| Induction | a recursive call on a smaller pattern, including `17n+p` | `Nat` and modular lemmas |
| Dependent motive | a def returning `Type` | refuting an equation |
| Split laws and proofs | `LAWS.bend`, `PROOF.bend` with `def Laws.name` | the claims file |

Termination is structural and mandatory. Mutual recursion is not allowed. `@unsafe` skips the check, and the checker then refuses the file: "2 defs rely on unsafe or foreign code".

Two limits found in practice: a catch-all `case k:` does not split into cases inside a proof, and rewriting goes one way, so the reverse needs `Equal.sym` with both sides written out.

**Does the checker emit proof terms or only success and diagnostics?**
Success and diagnostics on the terminal. `-o file.bendtt` writes the translation the kernel reads, 74 KB for the pilot. The exit code is reliable: 0 when every law holds, 1 otherwise.

**Can diagnostics and reduction traces be emitted as stable machine-readable data?**
No. Diagnostics are text and there are no reduction traces. The pilot reads exit codes and parses statements from its own sources.

**Which CPU and GPU backends ship, on which operating systems?**
Native CPU through clang 14 or newer, with `+RTS --threads`. GPU through Metal on macOS, or CUDA 12 or 13 on Linux. On this machine there is no clang, so `-o binary` fails with a clear message; checking, running through the JavaScript path, and emitting C and JavaScript all work.

**Is there a JavaScript, WebAssembly, C ABI or embeddable library interface?**
JavaScript: yes, as described above. A JavaScript file can also import a `.bend` file when Bend's loader is preloaded. C: emitted as source for a whole program; it needs a `main`. WebAssembly and a C library ABI: not documented.

**Can one cancel a running check or evaluation cleanly?**
There is no API for it. A check is a process and can be killed. A JavaScript call cannot be interrupted.

**How does the language bound superposition and synthesis searches?**
It has neither.

**Is arbitrary user code safe enough to expose, even inside a sandbox?**
No. Bend has effects for files, sockets and subprocesses, and foreign C and JavaScript imports. The `.mjs` target exports only non-IO defs, which makes compiled, reviewed code safe to ship. It does not make user-supplied source safe to compile.

**What else should a build know?**

- `--verdict` needs Lean 4.34.0 and builds the kernel on first use, which took 36 seconds. On NixOS the built kernel cannot start, because it asks for `/lib64/ld-linux-x86-64.so.2`. Setting `BENDTT` to [`nixos-bendtt.sh`](../experiments/bend2-ntt/nixos-bendtt.sh), which starts it through the Nix loader, works.
- `BEND_NO_TELEMETRY=1` turns telemetry off. Bend still writes an update check to `~/.bend/check.json`, and the kernel cache to `~/.bend/bendtt/`.
- `bend x.bend --publish` uploads to a public hub and cannot be undone. The gate never calls it.

## The first experiment

The September snapshot defined success in six steps.

| Step | Result |
| --- | --- |
| 1. Define vectors of length 8 over integers modulo 17 | done: `V8`, with `Nat` entries read modulo 17 |
| 2. Define the direct DFT using an element of order 8 | done: `dft8`, ω = 2 |
| 3. Define one radix-2 transform | done: `ntt8` |
| 4. Prove both functions equal for every length-8 input | done: `dft8_eq_ntt8`, and for every valid root |
| 5. Export one example, the theorem status and any reduction statistics as JSON | done: eight examples, seven headline laws and 48 lemmas. Bend 2 has no reduction statistics; the reference-reducer counts for the HVM4 variant are included and labelled |
| 6. Render the two outputs and proof tree in a throwaway Solid route | done, and kept: the site's `/ntt/` page also shows the network, the law behind each butterfly and the invalid root |

Its three success criteria:

- **The proof is checked by Bend 2.** Yes, and by the Lean-proven kernel.
- **The artifact is generated without scraping prose.** Yes: exit codes, parsed sources, executed code.
- **Standalone CI-ready check.** `verify-and-export.mjs --check` is deterministic and fails on drift.

## Next

1. Prove the inverse round trip, the one claim the pilot only tests.
2. Add linearity as the first law of the switchboard, on top of `FIELD.bend`.
3. Build HVM4, run `variant3-taelin-superposition.hvm` natively, and put its statistics next to the reference counts.
