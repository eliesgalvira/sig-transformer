# PROOF.bend
# ==========
# Proofs of the laws in LAWS.bend. FIELD.bend supplies the arithmetic.
#
# The argument has the same shape as the algorithm:
#
#   1. Split.     P(y) = E(y^2) + y * O(y^2), where E and O are the
#                 polynomials of the even- and odd-indexed coefficients.
#   2. Sign.      P(-y) = E(y^2) - y * O(y^2), because (-y)^2 = y^2.
#   3. Butterfly. At y = w^k these read X_k = E_k + w^k O_k and, since
#                 w^(k + N/2) = -(w^k), X_(k+N/2) = E_k - w^k O_k.
#   4. Induction. E_k and O_k are direct transforms of half the size with
#                 root w^2, so the half-size theorem replaces them by the
#                 half-size butterfly network.
#
# Each numbered step is one group of lemmas below.

import Base
import ./ntt8_mod17.bend as N
import ./FIELD.bend as Z
import ./LAWS.bend as Laws

# One term of a polynomial: x * y^n.
def Term(x: Nat, y: Nat, n: Nat) -> Nat:
  N.F.mul(x, N.F.pow(y, n))

# The even/odd split: P(y) = E(y^2) + y * O(y^2)
# ----------------------------------------------

# A size-2 polynomial: P(y) = a + y * b.
law split2:
  for +a: Nat
  for +b: Nat
  for +y: Nat
  {N.P2.eval(N.V2{a, b}, y) == N.F.add(a, N.F.mul(y, b)) : Nat}

def split2(a, b, y):
  %Z.mod_add_l(Nat.mul(a, 1n), N.F.mul(b, N.F.mul(y, 1n))) : {_ == N.F.add(a, N.F.mul(y, b)) : Nat}
  %Z.Nat.mul_one_r(a) : {N.F.mod(Nat.add(_, N.F.mul(b, N.F.mul(y, 1n)))) == N.F.add(a, N.F.mul(y, b)) : Nat}
  %Z.mod_mul_r(b, Nat.mul(y, 1n)) : {N.F.mod(Nat.add(a, _)) == N.F.add(a, N.F.mul(y, b)) : Nat}
  %Z.Nat.mul_one_r(y) : {N.F.mod(Nat.add(a, N.F.mod(Nat.mul(b, _)))) == N.F.add(a, N.F.mul(y, b)) : Nat}
  %Z.Nat.mul_comm(b, y) : {N.F.mod(Nat.add(a, N.F.mod(Nat.mul(b, y)))) == N.F.mod(Nat.add(a, N.F.mod(_))) : Nat}
  {==}

# P(y) = (x0 + x2 y^2) + y (x1 + x3 y^2)
law split4:
  for +v: N.V4
  for +y: Nat
  {N.P4.eval(v, y) == N.F.add(N.P2.eval(N.V4.evens(v), N.F.mul(y, y)), N.F.mul(y, N.P2.eval(N.V4.odds(v), N.F.mul(y, y)))) : Nat}

def split4(v, y):
  match v:
    case N.V4{+x0, +x1, +x2, +x3}:
      %Z.pow_sq(y, 1n) : {N.P4.eval(N.V4{x0, x1, x2, x3}, y) == N.F.add(N.F.add(Term(x0, y, 0n), N.F.mul(x2, _)), N.F.mul(y, N.F.add(Term(x1, y, 0n), N.F.mul(x3, _)))) : Nat}
      %Z.mul_distrib_l(y, Term(x1, y, 0n), Term(x3, y, 2n)) : {N.P4.eval(N.V4{x0, x1, x2, x3}, y) == N.F.add(N.F.add(Term(x0, y, 0n), Term(x2, y, 2n)), _) : Nat}
      %Z.mul_left_comm(x1, y, N.F.pow(y, 0n)) : {N.P4.eval(N.V4{x0, x1, x2, x3}, y) == N.F.add(N.F.add(Term(x0, y, 0n), Term(x2, y, 2n)), N.F.add(_, N.F.mul(y, Term(x3, y, 2n)))) : Nat}
      %Z.mul_left_comm(x3, y, N.F.pow(y, 2n)) : {N.P4.eval(N.V4{x0, x1, x2, x3}, y) == N.F.add(N.F.add(Term(x0, y, 0n), Term(x2, y, 2n)), N.F.add(Term(x1, y, 1n), _)) : Nat}
      Z.shuffle4(Term(x0, y, 0n), Term(x1, y, 1n), Term(x2, y, 2n), Term(x3, y, 3n))

# The same split one size up.
law split8:
  for +v: N.V8
  for +y: Nat
  {N.P8.eval(v, y) == N.F.add(N.P4.eval(N.V8.evens(v), N.F.mul(y, y)), N.F.mul(y, N.P4.eval(N.V8.odds(v), N.F.mul(y, y)))) : Nat}

def split8(v, y):
  match v:
    case N.V8{+x0, +x1, +x2, +x3, +x4, +x5, +x6, +x7}:
      %Z.pow_sq(y, 1n) : {N.P8.eval(N.V8{x0, x1, x2, x3, x4, x5, x6, x7}, y) == N.F.add(N.F.add(Term(x0, y, 0n), N.F.add(N.F.mul(x2, _), N.F.add(N.F.mul(x4, N.F.pow(N.F.mul(y, y), 2n)), N.F.mul(x6, N.F.pow(N.F.mul(y, y), 3n))))), N.F.mul(y, N.F.add(Term(x1, y, 0n), N.F.add(N.F.mul(x3, _), N.F.add(N.F.mul(x5, N.F.pow(N.F.mul(y, y), 2n)), N.F.mul(x7, N.F.pow(N.F.mul(y, y), 3n))))))) : Nat}
      %Z.pow_sq(y, 2n) : {N.P8.eval(N.V8{x0, x1, x2, x3, x4, x5, x6, x7}, y) == N.F.add(N.F.add(Term(x0, y, 0n), N.F.add(Term(x2, y, 2n), N.F.add(N.F.mul(x4, _), N.F.mul(x6, N.F.pow(N.F.mul(y, y), 3n))))), N.F.mul(y, N.F.add(Term(x1, y, 0n), N.F.add(Term(x3, y, 2n), N.F.add(N.F.mul(x5, _), N.F.mul(x7, N.F.pow(N.F.mul(y, y), 3n))))))) : Nat}
      %Z.pow_sq(y, 3n) : {N.P8.eval(N.V8{x0, x1, x2, x3, x4, x5, x6, x7}, y) == N.F.add(N.F.add(Term(x0, y, 0n), N.F.add(Term(x2, y, 2n), N.F.add(Term(x4, y, 4n), N.F.mul(x6, _)))), N.F.mul(y, N.F.add(Term(x1, y, 0n), N.F.add(Term(x3, y, 2n), N.F.add(Term(x5, y, 4n), N.F.mul(x7, _)))))) : Nat}
      %Z.mul_distrib_l(y, Term(x1, y, 0n), N.F.add(Term(x3, y, 2n), N.F.add(Term(x5, y, 4n), Term(x7, y, 6n)))) : {N.P8.eval(N.V8{x0, x1, x2, x3, x4, x5, x6, x7}, y) == N.F.add(N.F.add(Term(x0, y, 0n), N.F.add(Term(x2, y, 2n), N.F.add(Term(x4, y, 4n), Term(x6, y, 6n)))), _) : Nat}
      %Z.mul_distrib_l(y, Term(x3, y, 2n), N.F.add(Term(x5, y, 4n), Term(x7, y, 6n))) : {N.P8.eval(N.V8{x0, x1, x2, x3, x4, x5, x6, x7}, y) == N.F.add(N.F.add(Term(x0, y, 0n), N.F.add(Term(x2, y, 2n), N.F.add(Term(x4, y, 4n), Term(x6, y, 6n)))), N.F.add(N.F.mul(y, Term(x1, y, 0n)), _)) : Nat}
      %Z.mul_distrib_l(y, Term(x5, y, 4n), Term(x7, y, 6n)) : {N.P8.eval(N.V8{x0, x1, x2, x3, x4, x5, x6, x7}, y) == N.F.add(N.F.add(Term(x0, y, 0n), N.F.add(Term(x2, y, 2n), N.F.add(Term(x4, y, 4n), Term(x6, y, 6n)))), N.F.add(N.F.mul(y, Term(x1, y, 0n)), N.F.add(N.F.mul(y, Term(x3, y, 2n)), _))) : Nat}
      %Z.mul_left_comm(x1, y, N.F.pow(y, 0n)) : {N.P8.eval(N.V8{x0, x1, x2, x3, x4, x5, x6, x7}, y) == N.F.add(N.F.add(Term(x0, y, 0n), N.F.add(Term(x2, y, 2n), N.F.add(Term(x4, y, 4n), Term(x6, y, 6n)))), N.F.add(_, N.F.add(N.F.mul(y, Term(x3, y, 2n)), N.F.add(N.F.mul(y, Term(x5, y, 4n)), N.F.mul(y, Term(x7, y, 6n)))))) : Nat}
      %Z.mul_left_comm(x3, y, N.F.pow(y, 2n)) : {N.P8.eval(N.V8{x0, x1, x2, x3, x4, x5, x6, x7}, y) == N.F.add(N.F.add(Term(x0, y, 0n), N.F.add(Term(x2, y, 2n), N.F.add(Term(x4, y, 4n), Term(x6, y, 6n)))), N.F.add(Term(x1, y, 1n), N.F.add(_, N.F.add(N.F.mul(y, Term(x5, y, 4n)), N.F.mul(y, Term(x7, y, 6n)))))) : Nat}
      %Z.mul_left_comm(x5, y, N.F.pow(y, 4n)) : {N.P8.eval(N.V8{x0, x1, x2, x3, x4, x5, x6, x7}, y) == N.F.add(N.F.add(Term(x0, y, 0n), N.F.add(Term(x2, y, 2n), N.F.add(Term(x4, y, 4n), Term(x6, y, 6n)))), N.F.add(Term(x1, y, 1n), N.F.add(Term(x3, y, 3n), N.F.add(_, N.F.mul(y, Term(x7, y, 6n)))))) : Nat}
      %Z.mul_left_comm(x7, y, N.F.pow(y, 6n)) : {N.P8.eval(N.V8{x0, x1, x2, x3, x4, x5, x6, x7}, y) == N.F.add(N.F.add(Term(x0, y, 0n), N.F.add(Term(x2, y, 2n), N.F.add(Term(x4, y, 4n), Term(x6, y, 6n)))), N.F.add(Term(x1, y, 1n), N.F.add(Term(x3, y, 3n), N.F.add(Term(x5, y, 5n), _)))) : Nat}
      Z.shuffle8(Term(x0, y, 0n), Term(x1, y, 1n), Term(x2, y, 2n), Term(x3, y, 3n), Term(x4, y, 4n), Term(x5, y, 5n), Term(x6, y, 6n), Term(x7, y, 7n))

# The lower butterfly output: P(-y) = E(y^2) - y * O(y^2).
law split4_neg:
  for +v: N.V4
  for +y: Nat
  {N.P4.eval(v, N.F.neg(y)) == N.F.sub(N.P2.eval(N.V4.evens(v), N.F.mul(y, y)), N.F.mul(y, N.P2.eval(N.V4.odds(v), N.F.mul(y, y)))) : Nat}

def split4_neg(v, y):
  %Z.mul_assoc(16n, y, N.P2.eval(N.V4.odds(v), N.F.mul(y, y))) : {N.P4.eval(v, N.F.neg(y)) == N.F.add(N.P2.eval(N.V4.evens(v), N.F.mul(y, y)), _) : Nat}
  %Z.neg_sq(y) : {N.P4.eval(v, N.F.neg(y)) == N.F.add(N.P2.eval(N.V4.evens(v), _), N.F.mul(N.F.neg(y), N.P2.eval(N.V4.odds(v), _))) : Nat}
  split4(v, N.F.neg(y))

# The lower butterfly output: P(-y) = E(y^2) - y * O(y^2).
law split8_neg:
  for +v: N.V8
  for +y: Nat
  {N.P8.eval(v, N.F.neg(y)) == N.F.sub(N.P4.eval(N.V8.evens(v), N.F.mul(y, y)), N.F.mul(y, N.P4.eval(N.V8.odds(v), N.F.mul(y, y)))) : Nat}

def split8_neg(v, y):
  %Z.mul_assoc(16n, y, N.P4.eval(N.V8.odds(v), N.F.mul(y, y))) : {N.P8.eval(v, N.F.neg(y)) == N.F.add(N.P4.eval(N.V8.evens(v), N.F.mul(y, y)), _) : Nat}
  %Z.neg_sq(y) : {N.P8.eval(v, N.F.neg(y)) == N.F.add(N.P4.eval(N.V8.evens(v), _), N.F.mul(N.F.neg(y), N.P4.eval(N.V8.odds(v), _))) : Nat}
  split8(v, N.F.neg(y))

# Butterflies
# -----------

# The two outputs of butterfly k, written over the half-size evaluations
# E = P(evens) and O = P(odds) at the point (w^2)^k. Upper and Lower unfold to
# exactly what bfly4 and bfly8 compute once their inputs are direct DFTs.

def Upper4(+w: Nat, +v: N.V4, +k: Nat) -> Nat:
  N.F.add(N.P2.eval(N.V4.evens(v), N.F.pow(N.F.mul(w, w), k)), N.F.mul(N.F.pow(w, k), N.P2.eval(N.V4.odds(v), N.F.pow(N.F.mul(w, w), k))))

def Lower4(+w: Nat, +v: N.V4, +k: Nat) -> Nat:
  N.F.sub(N.P2.eval(N.V4.evens(v), N.F.pow(N.F.mul(w, w), k)), N.F.mul(N.F.pow(w, k), N.P2.eval(N.V4.odds(v), N.F.pow(N.F.mul(w, w), k))))

def Upper8(+w: Nat, +v: N.V8, +k: Nat) -> Nat:
  N.F.add(N.P4.eval(N.V8.evens(v), N.F.pow(N.F.mul(w, w), k)), N.F.mul(N.F.pow(w, k), N.P4.eval(N.V8.odds(v), N.F.pow(N.F.mul(w, w), k))))

def Lower8(+w: Nat, +v: N.V8, +k: Nat) -> Nat:
  N.F.sub(N.P4.eval(N.V8.evens(v), N.F.pow(N.F.mul(w, w), k)), N.F.mul(N.F.pow(w, k), N.P4.eval(N.V8.odds(v), N.F.pow(N.F.mul(w, w), k))))

# Butterfly k, upper output: X_k = E_k + w^k * O_k.
law butterfly4_upper:
  for +w: Nat
  for +v: N.V4
  for +k: Nat
  {N.P4.eval(v, N.F.pow(w, k)) == Upper4(w, v, k) : Nat}

def butterfly4_upper(w, v, k):
  %Z.pow_mul_sq(w, k) : {N.P4.eval(v, N.F.pow(w, k)) == N.F.add(N.P2.eval(N.V4.evens(v), _), N.F.mul(N.F.pow(w, k), N.P2.eval(N.V4.odds(v), _))) : Nat}
  split4(v, N.F.pow(w, k))

# Butterfly k, lower output: X_(k + 2) = E_k - w^k * O_k, given w^2 = -1.
law butterfly4_lower:
  for +w: Nat
  for h: {N.F.pow(w, 2n) == 16n : Nat}
  for +v: N.V4
  for +k: Nat
  {N.P4.eval(v, N.F.pow(w, Nat.add(k, 2n))) == Lower4(w, v, k) : Nat}

def butterfly4_lower(w, h, v, k):
  %Z.pow_half_turn(w, 2n, h, k) : {N.P4.eval(v, _) == Lower4(w, v, k) : Nat}
  %Z.pow_mul_sq(w, k) : {N.P4.eval(v, N.F.neg(N.F.pow(w, k))) == N.F.sub(N.P2.eval(N.V4.evens(v), _), N.F.mul(N.F.pow(w, k), N.P2.eval(N.V4.odds(v), _))) : Nat}
  split4_neg(v, N.F.pow(w, k))

# Butterfly k, upper output: X_k = E_k + w^k * O_k.
law butterfly8_upper:
  for +w: Nat
  for +v: N.V8
  for +k: Nat
  {N.P8.eval(v, N.F.pow(w, k)) == Upper8(w, v, k) : Nat}

def butterfly8_upper(w, v, k):
  %Z.pow_mul_sq(w, k) : {N.P8.eval(v, N.F.pow(w, k)) == N.F.add(N.P4.eval(N.V8.evens(v), _), N.F.mul(N.F.pow(w, k), N.P4.eval(N.V8.odds(v), _))) : Nat}
  split8(v, N.F.pow(w, k))

# Butterfly k, lower output: X_(k + 4) = E_k - w^k * O_k, given w^4 = -1.
law butterfly8_lower:
  for +w: Nat
  for h: {N.F.pow(w, 4n) == 16n : Nat}
  for +v: N.V8
  for +k: Nat
  {N.P8.eval(v, N.F.pow(w, Nat.add(k, 4n))) == Lower8(w, v, k) : Nat}

def butterfly8_lower(w, h, v, k):
  %Z.pow_half_turn(w, 4n, h, k) : {N.P8.eval(v, _) == Lower8(w, v, k) : Nat}
  %Z.pow_mul_sq(w, k) : {N.P8.eval(v, N.F.neg(N.F.pow(w, k))) == N.F.sub(N.P4.eval(N.V8.evens(v), _), N.F.mul(N.F.pow(w, k), N.P4.eval(N.V8.odds(v), _))) : Nat}
  split8_neg(v, N.F.pow(w, k))

# Vector extensionality
# ---------------------

# Two vectors are equal when their entries are.
law V4.ext:
  for -a0: Nat
  for -a1: Nat
  for -a2: Nat
  for -a3: Nat
  for -b0: Nat
  for -b1: Nat
  for -b2: Nat
  for -b3: Nat
  for e0: {a0 == b0 : Nat}
  for e1: {a1 == b1 : Nat}
  for e2: {a2 == b2 : Nat}
  for e3: {a3 == b3 : Nat}
  {N.V4{a0, a1, a2, a3} == N.V4{b0, b1, b2, b3} : N.V4}

def V4.ext(a0, a1, a2, a3, b0, b1, b2, b3, e0, e1, e2, e3):
  %e0 : {N.V4{a0, a1, a2, a3} == N.V4{_, b1, b2, b3} : N.V4}
  %e1 : {N.V4{a0, a1, a2, a3} == N.V4{a0, _, b2, b3} : N.V4}
  %e2 : {N.V4{a0, a1, a2, a3} == N.V4{a0, a1, _, b3} : N.V4}
  %e3 : {N.V4{a0, a1, a2, a3} == N.V4{a0, a1, a2, _} : N.V4}
  {==}

# Two vectors are equal when their entries are.
law V8.ext:
  for -a0: Nat
  for -a1: Nat
  for -a2: Nat
  for -a3: Nat
  for -a4: Nat
  for -a5: Nat
  for -a6: Nat
  for -a7: Nat
  for -b0: Nat
  for -b1: Nat
  for -b2: Nat
  for -b3: Nat
  for -b4: Nat
  for -b5: Nat
  for -b6: Nat
  for -b7: Nat
  for e0: {a0 == b0 : Nat}
  for e1: {a1 == b1 : Nat}
  for e2: {a2 == b2 : Nat}
  for e3: {a3 == b3 : Nat}
  for e4: {a4 == b4 : Nat}
  for e5: {a5 == b5 : Nat}
  for e6: {a6 == b6 : Nat}
  for e7: {a7 == b7 : Nat}
  {N.V8{a0, a1, a2, a3, a4, a5, a6, a7} == N.V8{b0, b1, b2, b3, b4, b5, b6, b7} : N.V8}

def V8.ext(a0, a1, a2, a3, a4, a5, a6, a7, b0, b1, b2, b3, b4, b5, b6, b7, e0, e1, e2, e3, e4, e5, e6, e7):
  %e0 : {N.V8{a0, a1, a2, a3, a4, a5, a6, a7} == N.V8{_, b1, b2, b3, b4, b5, b6, b7} : N.V8}
  %e1 : {N.V8{a0, a1, a2, a3, a4, a5, a6, a7} == N.V8{a0, _, b2, b3, b4, b5, b6, b7} : N.V8}
  %e2 : {N.V8{a0, a1, a2, a3, a4, a5, a6, a7} == N.V8{a0, a1, _, b3, b4, b5, b6, b7} : N.V8}
  %e3 : {N.V8{a0, a1, a2, a3, a4, a5, a6, a7} == N.V8{a0, a1, a2, _, b4, b5, b6, b7} : N.V8}
  %e4 : {N.V8{a0, a1, a2, a3, a4, a5, a6, a7} == N.V8{a0, a1, a2, a3, _, b5, b6, b7} : N.V8}
  %e5 : {N.V8{a0, a1, a2, a3, a4, a5, a6, a7} == N.V8{a0, a1, a2, a3, a4, _, b6, b7} : N.V8}
  %e6 : {N.V8{a0, a1, a2, a3, a4, a5, a6, a7} == N.V8{a0, a1, a2, a3, a4, a5, _, b7} : N.V8}
  %e7 : {N.V8{a0, a1, a2, a3, a4, a5, a6, a7} == N.V8{a0, a1, a2, a3, a4, a5, a6, _} : N.V8}
  {==}

# The theorem, one size at a time
# -------------------------------

# Base case, N = 2: one butterfly. The root must be -1.
def Laws.dft2w_eq_ntt2(w, h, v):
  match v:
    case N.V2{+a, +b}:
      %h : {N.dft2w(w, N.V2{a, b}) == N.V2{N.F.add(a, b), N.F.add(a, N.F.mul(_, b))} : N.V2}
      %split2(a, b, N.F.pow(w, 1n)) : {N.dft2w(w, N.V2{a, b}) == N.V2{N.F.add(a, b), _} : N.V2}
      %Z.add_mul_one(a, b) : {N.dft2w(w, N.V2{a, b}) == N.V2{_, N.P2.eval(N.V2{a, b}, N.F.pow(w, 1n))} : N.V2}
      %split2(a, b, 1n) : {N.dft2w(w, N.V2{a, b}) == N.V2{_, N.P2.eval(N.V2{a, b}, N.F.pow(w, 1n))} : N.V2}
      {==}

# Inductive step, N = 4: two size-2 transforms and two butterflies.
def Laws.dft4w_eq_ntt4w(w, h, v):
  %Laws.dft2w_eq_ntt2(N.F.mul(w, w), Z.root_sq(w, 1n, h), N.V4.evens(v)) : {N.dft4w(w, v) == N.bfly4(w, _, N.ntt2(N.V4.odds(v))) : N.V4}
  %Laws.dft2w_eq_ntt2(N.F.mul(w, w), Z.root_sq(w, 1n, h), N.V4.odds(v)) : {N.dft4w(w, v) == N.bfly4(w, N.dft2w(N.F.mul(w, w), N.V4.evens(v)), _) : N.V4}
  V4.ext(
    N.P4.eval(v, N.F.pow(w, 0n)), N.P4.eval(v, N.F.pow(w, 1n)),
    N.P4.eval(v, N.F.pow(w, 2n)), N.P4.eval(v, N.F.pow(w, 3n)),
    Upper4(w, v, 0n), Upper4(w, v, 1n),
    Lower4(w, v, 0n), Lower4(w, v, 1n),
    butterfly4_upper(w, v, 0n), butterfly4_upper(w, v, 1n),
    butterfly4_lower(w, h, v, 0n), butterfly4_lower(w, h, v, 1n))

# Inductive step, N = 8: two size-4 transforms and four butterflies.
def Laws.dft8w_eq_ntt8w(w, h, v):
  %Laws.dft4w_eq_ntt4w(N.F.mul(w, w), Z.root_sq(w, 2n, h), N.V8.evens(v)) : {N.dft8w(w, v) == N.bfly8(w, _, N.ntt4w(N.F.mul(w, w), N.V8.odds(v))) : N.V8}
  %Laws.dft4w_eq_ntt4w(N.F.mul(w, w), Z.root_sq(w, 2n, h), N.V8.odds(v)) : {N.dft8w(w, v) == N.bfly8(w, N.dft4w(N.F.mul(w, w), N.V8.evens(v)), _) : N.V8}
  V8.ext(
    N.P8.eval(v, N.F.pow(w, 0n)), N.P8.eval(v, N.F.pow(w, 1n)),
    N.P8.eval(v, N.F.pow(w, 2n)), N.P8.eval(v, N.F.pow(w, 3n)),
    N.P8.eval(v, N.F.pow(w, 4n)), N.P8.eval(v, N.F.pow(w, 5n)),
    N.P8.eval(v, N.F.pow(w, 6n)), N.P8.eval(v, N.F.pow(w, 7n)),
    Upper8(w, v, 0n), Upper8(w, v, 1n), Upper8(w, v, 2n), Upper8(w, v, 3n),
    Lower8(w, v, 0n), Lower8(w, v, 1n), Lower8(w, v, 2n), Lower8(w, v, 3n),
    butterfly8_upper(w, v, 0n), butterfly8_upper(w, v, 1n),
    butterfly8_upper(w, v, 2n), butterfly8_upper(w, v, 3n),
    butterfly8_lower(w, h, v, 0n), butterfly8_lower(w, h, v, 1n),
    butterfly8_lower(w, h, v, 2n), butterfly8_lower(w, h, v, 3n))

# The pilot instance, w = 2: the hypothesis 2^4 = 16 holds by computation.
def Laws.dft8_eq_ntt8(v):
  Laws.dft8w_eq_ntt8w(2n, {==}, v)

# An invalid root: w = 4
# ----------------------
# A disequality {a != b} is a function from a proof of {a == b} to Empty.
# Each proof below rewrites the impossible equation through a type that is
# Unit on the left-hand value and Empty on the right-hand one.

def IsOne(n: Nat) -> Type:
  match n:
    case 1n:
      Unit
    case k:
      Empty

def X0IsOne(v: N.V8) -> Type:
  match v:
    case N.V8{x0, x1, x2, x3, x4, x5, x6, x7}:
      IsOne(x0)

def X4IsOne(v: N.V8) -> Type:
  match v:
    case N.V8{x0, x1, x2, x3, x4, x5, x6, x7}:
      IsOne(x4)

# 4^4 computes to 1.
def Laws.bad_root_half_turn():
  e => (
    %e : IsOne(_)
    Unit{})

# The witness is x = [0, 1, 0, 0, 0, 0, 0, 0], the polynomial P(y) = y.
# Directly, X_4 = 4^4 = 1. The butterfly assumes w^4 = -1 and returns 16.
def Laws.bad_root_counterexample():
  (N.V8{0n, 1n, 0n, 0n, 0n, 0n, 0n, 0n}, e => (
    %e : X4IsOne(_)
    Unit{}))

# The witnesses are the impulses at index 0 and index 4: P(y) = 1 and
# P(y) = y^4 agree at every power of 4, because 4^4 = 1.
def Laws.bad_root_not_injective():
  (N.V8{1n, 0n, 0n, 0n, 0n, 0n, 0n, 0n},
    (N.V8{0n, 0n, 0n, 0n, 1n, 0n, 0n, 0n}, (e => (
      %e : X0IsOne(_)
      Unit{}), {==})))
