# Bend 2 pilot: an exact length-8 transform with a proof

This experiment proves, in Bend 2, that a direct DFT and a radix-2 butterfly network over the field Z_17 return the same vector for every input. It then compiles the proven code to JavaScript and exports a JSON manifest that a UI can draw from.

The Solid pilot renders both compiled transforms and the proof tree. From packages/signal-workbench-solid run `nix shell nixpkgs#pnpm --command pnpm exec vite` and open `/ntt/`.

## The result

- **Proved for every input.** `dft8(v) == ntt8(v)` for every length-8 vector `v`. Bend's checker accepts the proof, and so does `--verdict`, the second check by a kernel with a soundness proof in Lean.
- **Proved for every valid root.** The same equality holds for any root `w` with `w^4 = -1`, at sizes 2, 4 and 8. The pilot instance `w = 2` is a one-line corollary.
- **Proved to fail for an invalid root.** With `w = 4` the hypothesis is false, the two algorithms disagree on a concrete vector, and the transform is not invertible. All three are laws with proofs.
- **Compiled and tested.** The compiled module agrees exactly with an independent JavaScript oracle on 8,144 vectors.
- **Not proved.** `intt8(ntt8(v)) = v` is tested on 6,144 of those vectors but has no Bend proof.

## Run it

```sh
# the gate: check proofs, compile, test, rewrite dist/ and the manifest
node experiments/bend2-ntt/verify-and-export.mjs

# the same, writing nothing and failing on any drift (for CI)
node experiments/bend2-ntt/verify-and-export.mjs --check

# the Interaction Calculus comparison on its own
node experiments/bend2-ntt/ic-reduction-compare.mjs
```

Both scripts have no dependencies and were run with Node 24. The first also needs Bend 2.0.39: set `BEND_BIN`, or put `bend` on `PATH`. A full run takes about two seconds.

To check the proofs by hand:

```sh
cd experiments/bend2-ntt
BEND_NO_TELEMETRY=1 bend PROOF.bend --check-only   # exit 0: every law holds
BEND_NO_TELEMETRY=1 bend PROOF.bend --verdict      # the same, by the Lean-proven kernel
```

`--verdict` needs Lean 4.34.0 on `PATH` the first time, to build the kernel. On NixOS it also needs `BENDTT="$PWD/nixos-bendtt.sh"`.

## Files

| File | What it holds |
| --- | --- |
| `ntt8_mod17.bend` | The code: the field, sized vectors, `dft8`, `ntt8`, `intt8`. The only file compiled to JavaScript. |
| `LAWS.bend` | The seven claims, stated and left open. Read this to know what is established. |
| `FIELD.bend` | 37 arithmetic lemmas: the naturals, reduction modulo 17, the field laws. |
| `PROOF.bend` | The split, the butterflies, the induction, and the invalid-root proofs. Checking it is the gate. |
| `dist/ntt8_mod17.mjs` | The compiled ES module. Generated; do not edit. |
| `oracle.mjs` | An independent JavaScript direct DFT and iterative radix-2 NTT, plus the test vectors. |
| `verify-and-export.mjs` | The gate. Writes `dist/` and the manifest. |
| `ntt8-mod17.manifest.json` | The artifact for the UI. Generated; do not edit. |
| `ntt8-mod17.manifest.schema.json` | JSON Schema for the manifest, with a description on every part. |
| `variant3-taelin-superposition.hvm` | The transform as HVM4 programs, including the superposition variant. |
| `ic-reduction-compare.mjs` | A reference Interaction Calculus reducer that runs the `.hvm` file and counts interactions. |
| `ic-reduction-compare.json` | Its report. Generated; do not edit. |
| `nixos-bendtt.sh` | Starts the `--verdict` kernel on NixOS. See the notes below. |

## The mathematics

The field is Z_17. The transform length is N = 8 and the root is ω = 2, a primitive 8th root of unity:

| | |
| --- | --- |
| ω^0 … ω^7 | 1, 2, 4, 8, 16, 15, 13, 9 |
| ω^4 | 16 = −1 |
| ω^−1 | 9 |
| N^−1 | 15 |
| roots with w^4 = −1 | 2, 8, 9, 15 |

A vector `x0 … x7` is read as the polynomial P(y) = Σ x_j y^j. The two implementations are:

1. **`dft8`, the specification.** X_k = P(ω^k) = Σ_j x_j ω^(jk), each output computed on its own. O(N²).
2. **`ntt8`, radix-2 Cooley–Tukey.** Split the coefficients by index parity, transform both halves with ω², and combine with butterflies X_k = E_k + ω^k O_k and X_(k+4) = E_k − ω^k O_k. O(N log N).

### Representation

A field element is a Bend `Nat`, read modulo 17. Every operation returns the representative in 0..16. Two consequences:

- The laws hold for every `Nat`, not only for 0..16, so the theorem covers all 17⁸ vectors over Z_17 and more.
- Proofs go by ordinary induction on `Nat`. `U32` would have been the natural runtime type, but Base proves nothing about `U32` division and its values are 32-bit words.

Subtraction is `a + 16·b`, since 16 = −1. That costs one extra multiplication per butterfly and keeps the algebra to addition and multiplication.

### The proof

The proof has the shape of the algorithm. Each step is a group of lemmas in `PROOF.bend`.

1. **Split** (`split2`, `split4`, `split8`). P(y) = E(y²) + y·O(y²), where E and O are the polynomials of the even- and odd-indexed coefficients. This is ring algebra: turn powers of y² into even powers of y, distribute y, reorder the sum.
2. **Sign** (`split4_neg`, `split8_neg`). P(−y) = E(y²) − y·O(y²), because (−y)² = y² (`neg_sq`). This is where one half-size transform starts serving two outputs.
3. **Butterfly** (`butterfly4_upper`, `butterfly4_lower`, `butterfly8_upper`, `butterfly8_lower`). At y = w^k the two lines above are the two outputs of butterfly k. The lower one uses the hypothesis: w^(N/2) = −1 gives w^(k+N/2) = −(w^k) (`pow_half_turn`).
4. **Induction** (`dft2w_eq_ntt2`, `dft4w_eq_ntt4w`, `dft8w_eq_ntt8w`). E_k and O_k are direct transforms of half the size with root w². The half-size theorem rewrites them into the half-size network, and its hypothesis follows from the current one (`root_sq`).

`dft8_eq_ntt8` then instantiates the size-8 theorem at w = 2, where the hypothesis 2⁴ = 16 holds by computation.

Underneath sit the lemmas of `FIELD.bend`. Base ships no facts about `Nat.add` or `Nat.mul`, so the file starts from commutativity and associativity. The single lemma that knows the modulus is `mod_add_l`, an induction in steps of 17 with seventeen base cases; every other fact about reduction follows from it.

### What breaks with an invalid root

4 has order 4, so 4⁴ = 1 rather than −1. `LAWS.bend` records the consequences:

| Law | Says | Witness |
| --- | --- | --- |
| `bad_root_half_turn` | 4⁴ ≠ 16 | 4⁴ computes to 1 |
| `bad_root_counterexample` | the network and the direct sum differ | x = [0,1,0,0,0,0,0,0]: output 4 is 1 directly, 16 from the butterfly |
| `bad_root_not_injective` | two inputs share a spectrum | the impulses at index 0 and index 4 |

Trying to use the general theorem at w = 4 fails at exactly one place, the hypothesis: Bend reports `expected: 1n, observed: 16n`. `verify-and-export.mjs` keeps that attempt as a control.

## What was verified, and how

| Claim | Evidence |
| --- | --- |
| The seven laws of `LAWS.bend` | `bend PROOF.bend --check-only` exits 0 |
| The same, by a proven kernel | `bend PROOF.bend --verdict` prints `ALL PROOFS CHECK` |
| The gate can fail | four controls are rejected: open claims, a false root, a mutated butterfly, a false disequality |
| The compiled module computes the transform | exact agreement with `oracle.mjs` on 8 named vectors, all 136 scalar multiples of basis vectors, 5,000 random vectors, 1,000 random vectors with entries up to 999, and 2,000 vectors across the four valid roots |
| The inverse round trip | tested on the first 6,144 of those vectors; not proved |

`--check-only` and the controls run on every invocation. `--verdict` runs when `BENDTT` is set, when `lean` is on `PATH`, or when `--verdict` is passed; otherwise generation records `not_run` and check mode skips comparison of the stored verdict.

### Notes on Bend 2.0.39

These came up while building the pilot.

- **`--verdict` on NixOS.** Bend builds the kernel from `bend2/bendtt.lean` with Lean 4.34.0 into `~/.bend/bendtt/<hash>/`. That took 36 seconds. The binary it links asks for `/lib64/ld-linux-x86-64.so.2`, which NixOS does not have, so the run stops with "Could not start dynamically linked executable". Pointing `BENDTT` at `nixos-bendtt.sh`, which starts the same binary through the Nix glibc loader, fixes it; the recheck then takes about a second.
- **Unvalidated `Nat`s in the JavaScript module.** A `Nat` passed as an argument is checked. A `Nat` inside a constructor, such as a field of `V8`, is not. A non-integer there makes the compiled `F.mod` loop forever, since it subtracts 17 and compares with `===`. Callers must check the length and reduce each safe natural coefficient modulo 17 first; `verify-and-export.mjs` shows the wrapper.
- **A catch-all case does not split.** `case k:` after `case 17n+p:` leaves `F.mod(k)` stuck in a proof. The seventeen cases have to be written out.
- **Rewrites go one way.** `%e : P` replaces the right-hand side of `e` by its left-hand side. Going the other way needs `Equal.sym` with both sides spelled out, so each lemma is stated in the direction its users need.
- **State outside the repository.** Bend writes `~/.bend/check.json` (an update check, also with `BEND_NO_TELEMETRY=1`) and the kernel cache under `~/.bend/bendtt/`.
- **Speed.** Checking all 55 laws takes 0.3 seconds.

### The code is written to be obviously right, not fast

`dft8` recomputes every power from scratch. One call makes 316 field multiplications and 56 additions, against the 64 and 56 of a table-driven direct DFT. `ntt8` makes 30 multiplications and 24 additions, against 12 and 24: it also recomputes twiddles, and each subtraction is a multiplication by 16. Those numbers were measured once on the compiled module. The comparison table below uses textbook counts and the reference reducer instead.

## Variant 3: one evaluation over superposed roots

Bend 2 runs on its own runtime, BendRT. It has no superpositions and does not target HVM4, so this variant cannot be written in Bend 2 today. It is written for HVM4 in `variant3-taelin-superposition.hvm` and executed by the reference reducer in `ic-reduction-compare.mjs`.

**No native HVM4 run was made.** `hvm4` is not installed here. Every number in this section comes from the reference reducer, and every report says so with `"runtime": "reference-ic-evaluator"` and `"hvm4_native_available": false`. The idea is Victor Taelin's (project brief, citing a post dated 2026-12-02). We could not retrieve his code, so the construction is ours.

### The idea

Evaluate p(x) = even(x²) + x·odd(x²) once, with x a superposition of all eight roots, and let the runtime share the work that the FFT shares by hand.

### Where the sharing comes from

It does not come from writing `x * x`. If x = `&A{r, −r}`, HVM4 computes `x * x` as `&A{r·r, (−r)·(−r)}`: a superposition of two equal numbers that still carries the label A. No interaction rule merges equal branches, so everything downstream is done twice. The control program does exactly this and needs 80 multiplications, more than plain direct evaluation.

The sharing has to be in the data. The roots are superposed with one label per bit of the exponent, and the top label of each level pairs r with −r:

| Level | Value | Labels | Branches |
| --- | --- | --- | --- |
| x | `&A{&B{&C{1,2},&C{4,8}}, &B{&C{16,15},&C{13,9}}}` | A, B, C | 8 |
| x² | `&B{&C{1,4}, &C{16,13}}` | B, C | 4 |
| x⁴ | `&C{1,16}` | C | 2 |

Squaring a level gives the next one with the sign label gone, because r and −r have the same square. The evaluator receives this tower. The recursive calls on x² then run on 4 branches instead of 8, and the single multiplication `x * odd(x²)` fans their results back out to 8. That is N multiplications per level and log₂ N levels.

The inline variant computes the tower inside the evaluator. Each level first projects the positive branch out of the sign superposition with a dup of the same label, which annihilates it, and squares that. The negative branch is never used, so it is never computed.

### Counts on the reference reducer

All five programs return the same eight numbers as the oracle on 308 vectors. The counts are the same for every vector, and the multiplication counts equal the predicted formulas.

| Program | Multiplications | Predicted | Add/sub | mod 17 | All arithmetic | Interactions |
| --- | ---: | --- | ---: | ---: | ---: | ---: |
| Variant 1: direct evaluation (Horner at each root) | 64 | N² | 64 | 64 | 192 | 712 |
| Variant 2: radix-2 Cooley–Tukey | 12 | (N/2) log₂ N | 36 | 36 | 84 | 480 |
| Variant 3: superposition, tower supplied | 24 | N log₂ N | 24 | 24 | 72 | 296 |
| Variant 3: superposition, tower computed inline | 32 | N log₂ N + N(log₂ N − 1)/2 | 24 | 32 | 88 | 331 |
| Control: superposition, squares as `x * x` | 80 | N(N − 1) + N(N/2 − 1) | 56 | 80 | 216 | 916 |

How to read this:

- **Multiplications are the comparable column.** One per `OP2-NUM-NUM` interaction on `*`. These counts assume lazy evaluation. Superposition readout into a list is excluded.
- **Variant 3 uses twice the multiplications of Cooley–Tukey.** A butterfly computes t = ω^k·O once and uses it with both signs. The superposition multiplies each of the two signed roots by O separately. Both are O(N log N).
- **Interaction totals depend on the encoding.** Variant 2 pays for building and joining lists; Variant 3 pays for dup–sup commutations. HVM4 would count differently.
- **Variant 2's higher add/sub and mod counts** come from writing subtraction as `(e + 17 − t) % 17` and reducing t first.

### The algorithm table

| | Variant 1: direct DFT | Variant 2: radix-2 Cooley–Tukey | Variant 3: superposition FFT |
| --- | --- | --- | --- |
| Idea | every output on its own | butterflies share ω^k·O_k | one evaluation; the labels of x² share the work |
| Field multiplications | N² = 64 | (N/2) log₂ N = 12 | N log₂ N = 24 |
| Bend 2 | `dft8`, the specification | `ntt8`, proved equal to `dft8` | not expressible |
| JavaScript | compiled | compiled | none |
| HVM4 specification | `@v1` | `@v2` | `@v3`, `@v3_inline` |
| Evidence | proof and oracle | proof and oracle | oracle, on the reference reducer |

## The manifest

`ntt8-mod17.manifest.json` is the contract with a UI. `ntt8-mod17.manifest.schema.json` describes every part. In outline:

| Key | Contents |
| --- | --- |
| `compiler`, `verification` | compiler version, the two checks and their status, the controls, source hashes |
| `field` | p, N, ω, ω⁻¹, N⁻¹, the powers of ω, the valid roots |
| `theorems` | every law: Bend statement, binders, assumptions, status, proof location, and the laws its proof cites |
| `proof_tree` | the laws the pilot theorem rests on, dependencies first, and the induction as a tree |
| `butterfly_network` | three stages of four butterflies: wires, twiddles, the point each output evaluates at, and the law that justifies it |
| `examples` | eight vectors with direct and radix-2 outputs, the wire values after each stage, and the inverse round trip |
| `invalid_root` | the failed hypothesis and both counterexamples for w = 4 |
| `algorithms`, `variant3` | the comparison table and the superposition structure with measured counts |

The manifest is deterministic: it has no timestamps or paths, and the random tests are seeded. Proof status comes from exit codes. Statements are parsed from the `.bend` sources. Nothing is taken from compiler messages.

`butterfly_network` and `proof_tree.induction` have the same shape on purpose. Butterfly `s3.b0.k1` is justified by `PROOF/butterfly8_upper` and `PROOF/butterfly8_lower`; the block it belongs to is a node of the induction tree.

## Using the compiled module

```js
import ntt from "./dist/ntt8_mod17.mjs";

const X = ntt.ntt8({ $: "V8", x0: 1, x1: 2, x2: 3, x3: 4, x4: 5, x5: 6, x6: 7, x7: 8 });
// { $: "V8", x0: 2, x1: 8, x2: 14, x3: 6, x4: 13, x5: 3, x6: 12, x7: 1 }
```

Every non-IO def is exported under its Bend name, so `ntt["F.mul"](16, 16)` is 1. The module runs on one thread. Validate inputs before calling: require exactly eight safe natural coefficients for V8 and reduce each modulo 17.

Bend can also bundle for the browser directly. `bend page.html -o out` turned a page that imports `ntt8_mod17.bend` into a 4 KB script.

## Standalone CI-ready check

The repository workflow does not invoke this command. The Linux x64 [Bend 2.0.39 release archive](https://github.com/bendlang/bend/releases/download/v2.0.39/bend-2.0.39-linux-x64.tar.gz) has SHA-256 (SRI) `sha256-bPRi/Y9wsJSklQ67cJqcT/2PHRGJ2c7fH9Y81dBBx6s=`.

```sh
BEND_BIN=/path/to/bend node experiments/bend2-ntt/verify-and-export.mjs --check
```

This fails if a proof fails, if a control is accepted, if the compiled module differs from the oracle, or if `dist/`, the manifest or the IC report differ from a fresh build. Add `--verdict` where Lean 4.34.0 is available.

The manifest pins the compiler version, so a different Bend release shows up as drift.

## Next

- Prove the inverse round trip.
- Run the `.hvm` file on native HVM4 and put its statistics next to the reference counts.
