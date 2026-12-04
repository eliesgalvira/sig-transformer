# ntt8_mod17.bend
# ===============
# Exact length-8 number-theoretic transform over the field Z_17.
#
#   p = 17, N = 8, w = 2 (a primitive 8th root of unity: 2^4 = 16 = -1, 2^8 = 1)
#   powers of w: [1, 2, 4, 8, 16, 15, 13, 9], w^-1 = 9, N^-1 = 15
#
# Two implementations of the same transform live here:
#
#   dft8  the mathematical specification, X_k = sum_j x_j * w^(j*k)   (O(N^2))
#   ntt8  the recursive radix-2 Cooley-Tukey butterfly network        (O(N log N))
#
# LAWS.bend states that they agree on every input and PROOF.bend proves it.
# This file holds only code that runs: `bend ntt8_mod17.bend -o x.mjs`
# compiles exactly these defs to JavaScript.
#
# Representation. A field element is a `Nat`, read modulo 17. Every operation
# returns the canonical representative 0..16, so inputs do not need to be
# reduced beforehand: the laws hold for every `Nat`, not only for 0..16.
# `Nat` (not `U32`) is deliberate: Base proves nothing about `U32` division,
# while `Nat` arithmetic is structural and open to induction.

import Base

# The field Z_17
# --------------

# The canonical representative of n modulo 17.
def F.mod(n: Nat) -> Nat:
  match n:
    case 17n+p:
      F.mod(p)
    case k:
      k

def F.add(a: Nat, b: Nat) -> Nat:
  F.mod(Nat.add(a, b))

def F.mul(a: Nat, b: Nat) -> Nat:
  F.mod(Nat.mul(a, b))

# -a = 16 * a, since 16 = -1 (mod 17).
def F.neg(a: Nat) -> Nat:
  F.mul(16n, a)

def F.sub(a: Nat, b: Nat) -> Nat:
  F.add(a, F.neg(b))

# y^n by repeated multiplication.
def F.pow(+y: Nat, n: Nat) -> Nat:
  match n:
    case 0n:
      1n
    case 1n+p:
      F.mul(y, F.pow(y, p))

# Sized vectors
# -------------

type V2 is Data:
  V2{x0: Nat, x1: Nat}

type V4 is Data:
  V4{x0: Nat, x1: Nat, x2: Nat, x3: Nat}

type V8 is Data:
  V8{x0: Nat, x1: Nat, x2: Nat, x3: Nat, x4: Nat, x5: Nat, x6: Nat, x7: Nat}

# Polynomial evaluation: P(y) = sum_j x_j * y^j
# ---------------------------------------------
# A vector is the coefficient list of a polynomial. The sum is written in the
# natural order j = 0, 1, 2, ..., one power of y per term.

def P2.eval(v: V2, +y: Nat) -> Nat:
  match v:
    case V2{x0, x1}:
      F.add(F.mul(x0, F.pow(y, 0n)),
            F.mul(x1, F.pow(y, 1n)))

def P4.eval(v: V4, +y: Nat) -> Nat:
  match v:
    case V4{x0, x1, x2, x3}:
      F.add(F.mul(x0, F.pow(y, 0n)),
      F.add(F.mul(x1, F.pow(y, 1n)),
      F.add(F.mul(x2, F.pow(y, 2n)),
            F.mul(x3, F.pow(y, 3n)))))

def P8.eval(v: V8, +y: Nat) -> Nat:
  match v:
    case V8{x0, x1, x2, x3, x4, x5, x6, x7}:
      F.add(F.mul(x0, F.pow(y, 0n)),
      F.add(F.mul(x1, F.pow(y, 1n)),
      F.add(F.mul(x2, F.pow(y, 2n)),
      F.add(F.mul(x3, F.pow(y, 3n)),
      F.add(F.mul(x4, F.pow(y, 4n)),
      F.add(F.mul(x5, F.pow(y, 5n)),
      F.add(F.mul(x6, F.pow(y, 6n)),
            F.mul(x7, F.pow(y, 7n)))))))))

# Variant 1: the direct DFT (the specification)
# ---------------------------------------------
# X_k = P(w^k) = sum_j x_j * (w^k)^j = sum_j x_j * w^(j*k).
# N evaluations of N terms each: O(N^2).

def dft2w(+w: Nat, +v: V2) -> V2:
  V2{P2.eval(v, F.pow(w, 0n)), P2.eval(v, F.pow(w, 1n))}

def dft4w(+w: Nat, +v: V4) -> V4:
  V4{P4.eval(v, F.pow(w, 0n)), P4.eval(v, F.pow(w, 1n)),
     P4.eval(v, F.pow(w, 2n)), P4.eval(v, F.pow(w, 3n))}

def dft8w(+w: Nat, +v: V8) -> V8:
  V8{P8.eval(v, F.pow(w, 0n)), P8.eval(v, F.pow(w, 1n)),
     P8.eval(v, F.pow(w, 2n)), P8.eval(v, F.pow(w, 3n)),
     P8.eval(v, F.pow(w, 4n)), P8.eval(v, F.pow(w, 5n)),
     P8.eval(v, F.pow(w, 6n)), P8.eval(v, F.pow(w, 7n))}

# Variant 2: radix-2 Cooley-Tukey
# -------------------------------
# Split the coefficients by index parity, transform both halves with the
# squared root, then combine with butterflies:
#
#   X_k       = E_k + w^k * O_k
#   X_(k+N/2) = E_k - w^k * O_k
#
# The second line needs w^(N/2) = -1. That is the only fact about w the
# algorithm relies on, and it is the hypothesis of the general law.

def V4.evens(v: V4) -> V2:
  match v:
    case V4{x0, x1, x2, x3}:
      V2{x0, x2}

def V4.odds(v: V4) -> V2:
  match v:
    case V4{x0, x1, x2, x3}:
      V2{x1, x3}

def V8.evens(v: V8) -> V4:
  match v:
    case V8{x0, x1, x2, x3, x4, x5, x6, x7}:
      V4{x0, x2, x4, x6}

def V8.odds(v: V8) -> V4:
  match v:
    case V8{x0, x1, x2, x3, x4, x5, x6, x7}:
      V4{x1, x3, x5, x7}

# Size 2: one butterfly with twiddle w^0 = 1 (the root is 16 = -1).
def ntt2(v: V2) -> V2:
  match v:
    case V2{+a, +b}:
      V2{F.add(a, b), F.sub(a, b)}

# Two butterflies with twiddles w^0, w^1 (w is the size-4 root here).
def bfly4(+w: Nat, e: V2, o: V2) -> V4:
  match e o:
    case V2{+e0, +e1} V2{o0, o1}:
      +t0 = F.mul(F.pow(w, 0n), o0)
      +t1 = F.mul(F.pow(w, 1n), o1)
      V4{F.add(e0, t0), F.add(e1, t1),
         F.sub(e0, t0), F.sub(e1, t1)}

# Four butterflies with twiddles w^0 .. w^3.
def bfly8(+w: Nat, e: V4, o: V4) -> V8:
  match e o:
    case V4{+e0, +e1, +e2, +e3} V4{o0, o1, o2, o3}:
      +t0 = F.mul(F.pow(w, 0n), o0)
      +t1 = F.mul(F.pow(w, 1n), o1)
      +t2 = F.mul(F.pow(w, 2n), o2)
      +t3 = F.mul(F.pow(w, 3n), o3)
      V8{F.add(e0, t0), F.add(e1, t1), F.add(e2, t2), F.add(e3, t3),
         F.sub(e0, t0), F.sub(e1, t1), F.sub(e2, t2), F.sub(e3, t3)}

def ntt4w(+w: Nat, +v: V4) -> V4:
  bfly4(w, ntt2(V4.evens(v)), ntt2(V4.odds(v)))

def ntt8w(+w: Nat, +v: V8) -> V8:
  bfly8(w, ntt4w(F.mul(w, w), V8.evens(v)), ntt4w(F.mul(w, w), V8.odds(v)))

# The pilot instance: w = 2
# -------------------------

def dft8(v: V8) -> V8:
  dft8w(2n, v)

def ntt8(v: V8) -> V8:
  ntt8w(2n, v)

# Inverse transform: the same network with w^-1 = 9, scaled by N^-1 = 15.
def V8.scale(+c: Nat, v: V8) -> V8:
  match v:
    case V8{x0, x1, x2, x3, x4, x5, x6, x7}:
      V8{F.mul(c, x0), F.mul(c, x1), F.mul(c, x2), F.mul(c, x3),
         F.mul(c, x4), F.mul(c, x5), F.mul(c, x6), F.mul(c, x7)}

def intt8(v: V8) -> V8:
  V8.scale(15n, ntt8w(9n, v))

# The canonical form of a vector: every entry reduced modulo 17.
def V8.mod(v: V8) -> V8:
  match v:
    case V8{x0, x1, x2, x3, x4, x5, x6, x7}:
      V8{F.mod(x0), F.mod(x1), F.mod(x2), F.mod(x3),
         F.mod(x4), F.mod(x5), F.mod(x6), F.mod(x7)}
