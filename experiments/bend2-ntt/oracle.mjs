// oracle.mjs
// Independent JavaScript reference for the length-8 transform over Z_17.
//
// Nothing here is derived from the Bend sources or from the compiled module.
// The two transforms are written the way a textbook would write them, and on
// purpose not the way ntt8_mod17.bend does: the direct DFT reads its powers
// from a table indexed by (j * k) mod N, and the radix-2 NTT is the iterative
// in-place form with a bit-reversal permutation instead of a recursion.
// verify-and-export.mjs and ic-reduction-compare.mjs compare their subjects
// against these, element by element.

export const P = 17; // the field modulus
export const N = 8; // the transform length
export const OMEGA = 2; // a primitive N-th root of unity modulo P

export const mod = (a) => ((a % P) + P) % P;

export function modPow(base, exp) {
  let result = 1;
  for (let i = 0; i < exp; i++) result = mod(result * base);
  return result;
}

/** The multiplicative order of a modulo P (a must be nonzero modulo P). */
export function orderOf(a) {
  let x = mod(a);
  let order = 1;
  while (x !== 1) {
    x = mod(x * a);
    order++;
  }
  return order;
}

/** The inverse of a modulo P, found by search. */
export function inverseOf(a) {
  for (let b = 1; b < P; b++) if (mod(a * b) === 1) return b;
  throw new Error(`${a} has no inverse modulo ${P}`);
}

/** [w^0, w^1, ..., w^(count-1)] */
export function powersOf(w, count = N) {
  const out = [1];
  for (let i = 1; i < count; i++) out.push(mod(out[i - 1] * w));
  return out;
}

/** Direct DFT: X_k = sum_j x_j * w^(j*k). Quadratic, table-driven. */
export function dftDirect(x, w = OMEGA) {
  const n = x.length;
  const cycle = orderOf(w);
  const table = powersOf(w, cycle); // every power of w, once
  const out = new Array(n);
  for (let k = 0; k < n; k++) {
    let sum = 0;
    for (let j = 0; j < n; j++) {
      sum += mod(x[j]) * table[(j * k) % cycle]; // w^(j*k)
    }
    out[k] = mod(sum);
  }
  return out;
}

function bitReverse(i, bits) {
  let r = 0;
  for (let b = 0; b < bits; b++) r |= ((i >> b) & 1) << (bits - 1 - b);
  return r;
}

/**
 * Radix-2 Cooley-Tukey NTT, iterative and in place.
 * Assumes w^(n/2) = -1; like any radix-2 network it is wrong otherwise.
 * Returns the output and the state after every butterfly stage.
 */
export function nttRadix2Stages(x, w = OMEGA) {
  const n = x.length;
  const bits = Math.log2(n);
  const a = new Array(n);
  for (let i = 0; i < n; i++) a[bitReverse(i, bits)] = mod(x[i]);
  const stages = [];
  for (let size = 2; size <= n; size *= 2) {
    const step = modPow(w, n / size); // a primitive size-th root when w is valid
    for (let start = 0; start < n; start += size) {
      let twiddle = 1;
      for (let k = 0; k < size / 2; k++) {
        const e = a[start + k];
        const t = mod(twiddle * a[start + k + size / 2]);
        a[start + k] = mod(e + t);
        a[start + k + size / 2] = mod(e - t);
        twiddle = mod(twiddle * step);
      }
    }
    stages.push(a.slice());
  }
  return { output: a.slice(), stages };
}

export function nttRadix2(x, w = OMEGA) {
  return nttRadix2Stages(x, w).output;
}

/** Inverse transform: the same network with w^-1, scaled by n^-1. */
export function inttRadix2(X, w = OMEGA) {
  const nInv = inverseOf(X.length);
  return nttRadix2(X, inverseOf(w)).map((v) => mod(v * nInv));
}

/** Position i of the bit-reversed input order used by the butterfly network. */
export function bitReversedOrder(n = N) {
  const bits = Math.log2(n);
  return Array.from({ length: n }, (_, i) => bitReverse(i, bits));
}

// Test vectors
// ------------

export const NAMED_VECTORS = [
  { name: "impulse", description: "A single 1 at index 0. Its spectrum is flat.", input: [1, 0, 0, 0, 0, 0, 0, 0] },
  { name: "shifted-impulse", description: "A single 1 at index 1. Its spectrum lists the powers of the root.", input: [0, 1, 0, 0, 0, 0, 0, 0] },
  { name: "constant", description: "All ones. Only bin 0 is nonzero, with value N = 8.", input: [1, 1, 1, 1, 1, 1, 1, 1] },
  { name: "alternating", description: "1, -1 repeated (16 is -1 modulo 17). Only bin N/2 is nonzero.", input: [1, 16, 1, 16, 1, 16, 1, 16] },
  { name: "ramp", description: "The ramp 1..8.", input: [1, 2, 3, 4, 5, 6, 7, 8] },
  { name: "arbitrary-a", description: "An arbitrary vector over Z_17.", input: [3, 1, 4, 1, 5, 9, 2, 6] },
  { name: "arbitrary-b", description: "A vector using the top of the range, including 0 and 16.", input: [16, 0, 15, 2, 13, 11, 7, 16] },
  { name: "zero", description: "The zero vector.", input: [0, 0, 0, 0, 0, 0, 0, 0] },
];

/** A small deterministic generator (mulberry32) so runs are reproducible. */
export function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randomVector(rng, bound = P, length = N) {
  return Array.from({ length }, () => Math.floor(rng() * bound));
}

export function sameVector(a, b) {
  return a.length === b.length && a.every((v, i) => v === b[i]);
}
