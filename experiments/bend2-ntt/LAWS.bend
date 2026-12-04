# LAWS.bend
# =========
# The claims about ntt8_mod17.bend. This file only states them; each is an
# open claim until PROOF.bend fills it with a def of the same name.
# `bend PROOF.bend --check-only` is the gate: it fails while any law here is
# open or false.
#
# Read these as the contract. Nothing in PROOF.bend or FIELD.bend needs to be
# trusted or even read to know what has been established: the checker accepts
# a proof only if it proves exactly the statement written here.
#
# Vectors hold `Nat`s read modulo 17 (see ntt8_mod17.bend), so "for v: N.V8"
# ranges over every length-8 vector of naturals, which includes all 17^8
# vectors over Z_17.

import Base
import ./ntt8_mod17.bend as N

# Equivalence: direct DFT = radix-2 NTT
# -------------------------------------
# The hypothesis h says that w^(N/2) = -1 (16 is -1 modulo 17). It is the
# only property of the root the butterflies use, and it makes w a primitive
# N-th root of unity. In Z_17 the roots that satisfy it for N = 8 are
# 2, 8, 9 and 15.

# N = 2: the single butterfly computes the direct transform.
law dft2w_eq_ntt2:
  for +w: Nat
  for h: {N.F.pow(w, 1n) == 16n : Nat}
  for +v: N.V2
  {N.dft2w(w, v) == N.ntt2(v) : N.V2}

# N = 4: for every root with w^2 = -1 and every vector.
law dft4w_eq_ntt4w:
  for +w: Nat
  for +h: {N.F.pow(w, 2n) == 16n : Nat}
  for +v: N.V4
  {N.dft4w(w, v) == N.ntt4w(w, v) : N.V4}

# N = 8: for every root with w^4 = -1 and every vector.
law dft8w_eq_ntt8w:
  for +w: Nat
  for +h: {N.F.pow(w, 4n) == 16n : Nat}
  for +v: N.V8
  {N.dft8w(w, v) == N.ntt8w(w, v) : N.V8}

# The pilot theorem: with w = 2, the O(N^2) specification and the
# O(N log N) butterfly network agree on every length-8 vector.
law dft8_eq_ntt8:
  for +v: N.V8
  {N.dft8(v) == N.ntt8(v) : N.V8}

# An invalid root: w = 4
# ----------------------
# 4 has order 4, not 8. These laws record exactly what breaks.

# The hypothesis of dft8w_eq_ntt8w is false for w = 4: 4^4 = 1, not -1.
law bad_root_half_turn:
  {N.F.pow(4n, 4n) != 16n : Nat}

# Without the hypothesis the conclusion fails too: there is a vector on which
# the butterfly network run with w = 4 disagrees with the direct sum.
law bad_root_counterexample:
  exs v: N.V8
  {N.dft8w(4n, v) != N.ntt8w(4n, v) : N.V8}

# The direct transform with w = 4 is not even invertible: two different
# vectors have the same spectrum.
law bad_root_not_injective:
  exs u: N.V8
  exs v: N.V8
  {u != v : N.V8} & {N.dft8w(4n, u) == N.dft8w(4n, v) : N.V8}
