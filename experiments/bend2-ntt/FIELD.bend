# FIELD.bend
# ==========
# Arithmetic lemmas for ntt8_mod17.bend: the naturals, reduction modulo 17,
# and the field laws of Z_17 that follow. Nothing here mentions vectors or
# transforms, so later laws about the same field can reuse it.
#
# How to read a proof. Bend has no tactics. `%e : P` rewrites with the
# equation `e : {a == b}`: P is the current goal with `_` written where `b`
# occurs, and the goal that remains is P with `a` there. `{==}` closes a goal
# whose two sides compute to the same term. A recursive call is the induction
# hypothesis.
#
# Base ships no lemma about `Nat.add` or `Nat.mul`, so the first section
# proves the semiring laws from the definitions.

import Base
import ./ntt8_mod17.bend as N

# Natural numbers
# ---------------

# a + 0 = a
law Nat.add_zero_r:
  for +a: Nat
  {Nat.add(a, 0n) == a : Nat}

def Nat.add_zero_r(a):
  match a:
    case 0n:
      {==}
    case 1n+p:
      %Nat.add_zero_r(p) : {1n+Nat.add(p, 0n) == 1n+_ : Nat}
      {==}

# 1 + (a + b) = a + (1 + b)
law Nat.add_succ_r:
  for +a: Nat
  for +b: Nat
  {1n+Nat.add(a, b) == Nat.add(a, 1n+b) : Nat}

def Nat.add_succ_r(a, b):
  match a:
    case 0n:
      {==}
    case 1n+p:
      %Nat.add_succ_r(p, b) : {2n+Nat.add(p, b) == 1n+_ : Nat}
      {==}

# a + b = b + a
law Nat.add_comm:
  for +a: Nat
  for +b: Nat
  {Nat.add(a, b) == Nat.add(b, a) : Nat}

def Nat.add_comm(a, b):
  match a:
    case 0n:
      %Nat.add_zero_r(b) : {_ == Nat.add(b, 0n) : Nat}
      {==}
    case 1n+p:
      %Nat.add_succ_r(b, p) : {1n+Nat.add(p, b) == _ : Nat}
      %Nat.add_comm(p, b) : {1n+Nat.add(p, b) == 1n+_ : Nat}
      {==}

# (a + b) + c = a + (b + c)
law Nat.add_assoc:
  for +a: Nat
  for +b: Nat
  for +c: Nat
  {Nat.add(Nat.add(a, b), c) == Nat.add(a, Nat.add(b, c)) : Nat}

def Nat.add_assoc(a, b, c):
  match a:
    case 0n:
      {==}
    case 1n+p:
      %Nat.add_assoc(p, b, c) : {1n+Nat.add(Nat.add(p, b), c) == 1n+_ : Nat}
      {==}

# a + (b + c) = b + (a + c)
law Nat.add_left_comm:
  for +a: Nat
  for +b: Nat
  for +c: Nat
  {Nat.add(a, Nat.add(b, c)) == Nat.add(b, Nat.add(a, c)) : Nat}

def Nat.add_left_comm(a, b, c):
  match a:
    case 0n:
      {==}
    case 1n+p:
      %Nat.add_succ_r(b, Nat.add(p, c)) : {1n+Nat.add(p, Nat.add(b, c)) == _ : Nat}
      %Nat.add_left_comm(p, b, c) : {1n+Nat.add(p, Nat.add(b, c)) == 1n+_ : Nat}
      {==}

# a * 1 = a
law Nat.mul_one_r:
  for +a: Nat
  {a == Nat.mul(a, 1n) : Nat}

def Nat.mul_one_r(a):
  match a:
    case 0n:
      {==}
    case 1n+p:
      %Nat.mul_one_r(p) : {1n+p == 1n+_ : Nat}
      {==}

# 0 = a * 0
law Nat.mul_zero_r:
  for +a: Nat
  {0n == Nat.mul(a, 0n) : Nat}

def Nat.mul_zero_r(a):
  match a:
    case 0n:
      {==}
    case 1n+p:
      Nat.mul_zero_r(p)

# a * (1 + b) = a + a * b
law Nat.mul_succ_r:
  for +a: Nat
  for +b: Nat
  {Nat.add(a, Nat.mul(a, b)) == Nat.mul(a, 1n+b) : Nat}

def Nat.mul_succ_r(a, b):
  match a:
    case 0n:
      {==}
    case 1n+p:
      %Nat.mul_succ_r(p, b) : {1n+Nat.add(p, Nat.add(b, Nat.mul(p, b))) == 1n+Nat.add(b, _) : Nat}
      %Nat.add_left_comm(p, b, Nat.mul(p, b)) : {1n+Nat.add(p, Nat.add(b, Nat.mul(p, b))) == 1n+_ : Nat}
      {==}

# a * b = b * a
law Nat.mul_comm:
  for +a: Nat
  for +b: Nat
  {Nat.mul(a, b) == Nat.mul(b, a) : Nat}

def Nat.mul_comm(a, b):
  match a:
    case 0n:
      Nat.mul_zero_r(b)
    case 1n+p:
      %Nat.mul_succ_r(b, p) : {Nat.add(b, Nat.mul(p, b)) == _ : Nat}
      %Nat.mul_comm(p, b) : {Nat.add(b, Nat.mul(p, b)) == Nat.add(b, _) : Nat}
      {==}

# a * c + b * c = (a + b) * c
law Nat.mul_distrib_r:
  for +a: Nat
  for +b: Nat
  for +c: Nat
  {Nat.add(Nat.mul(a, c), Nat.mul(b, c)) == Nat.mul(Nat.add(a, b), c) : Nat}

def Nat.mul_distrib_r(a, b, c):
  match a:
    case 0n:
      {==}
    case 1n+p:
      %Nat.mul_distrib_r(p, b, c) : {Nat.add(Nat.add(c, Nat.mul(p, c)), Nat.mul(b, c)) == Nat.add(c, _) : Nat}
      Nat.add_assoc(c, Nat.mul(p, c), Nat.mul(b, c))

# a * b + a * c = a * (b + c)
law Nat.mul_distrib_l:
  for +a: Nat
  for +b: Nat
  for +c: Nat
  {Nat.add(Nat.mul(a, b), Nat.mul(a, c)) == Nat.mul(a, Nat.add(b, c)) : Nat}

def Nat.mul_distrib_l(a, b, c):
  %Nat.mul_comm(Nat.add(b, c), a) : {Nat.add(Nat.mul(a, b), Nat.mul(a, c)) == _ : Nat}
  %Nat.mul_distrib_r(b, c, a) : {Nat.add(Nat.mul(a, b), Nat.mul(a, c)) == _ : Nat}
  %Nat.mul_comm(a, b) : {Nat.add(Nat.mul(a, b), Nat.mul(a, c)) == Nat.add(_, Nat.mul(c, a)) : Nat}
  %Nat.mul_comm(a, c) : {Nat.add(Nat.mul(a, b), Nat.mul(a, c)) == Nat.add(Nat.mul(a, b), _) : Nat}
  {==}

# (a * b) * c = a * (b * c)
law Nat.mul_assoc:
  for +a: Nat
  for +b: Nat
  for +c: Nat
  {Nat.mul(Nat.mul(a, b), c) == Nat.mul(a, Nat.mul(b, c)) : Nat}

def Nat.mul_assoc(a, b, c):
  match a:
    case 0n:
      {==}
    case 1n+p:
      %Nat.mul_assoc(p, b, c) : {Nat.mul(Nat.add(b, Nat.mul(p, b)), c) == Nat.add(Nat.mul(b, c), _) : Nat}
      %Nat.mul_distrib_r(b, Nat.mul(p, b), c) : {_ == Nat.add(Nat.mul(b, c), Nat.mul(Nat.mul(p, b), c)) : Nat}
      {==}

# a * (b * c) = b * (a * c)
law Nat.mul_left_comm:
  for +a: Nat
  for +b: Nat
  for +c: Nat
  {Nat.mul(a, Nat.mul(b, c)) == Nat.mul(b, Nat.mul(a, c)) : Nat}

def Nat.mul_left_comm(a, b, c):
  %Nat.mul_assoc(b, a, c) : {Nat.mul(a, Nat.mul(b, c)) == _ : Nat}
  %Nat.mul_comm(a, b) : {Nat.mul(a, Nat.mul(b, c)) == Nat.mul(_, c) : Nat}
  %Nat.mul_assoc(a, b, c) : {_ == Nat.mul(Nat.mul(a, b), c) : Nat}
  {==}

# (a * c) * (b * d) = (a * b) * (c * d)
law Nat.mul_medial:
  for +a: Nat
  for +b: Nat
  for +c: Nat
  for +d: Nat
  {Nat.mul(Nat.mul(a, c), Nat.mul(b, d)) == Nat.mul(Nat.mul(a, b), Nat.mul(c, d)) : Nat}

def Nat.mul_medial(a, b, c, d):
  %Equal.sym(Nat, Nat.mul(Nat.mul(a, b), Nat.mul(c, d)), Nat.mul(a, Nat.mul(b, Nat.mul(c, d))), Nat.mul_assoc(a, b, Nat.mul(c, d))) : {Nat.mul(Nat.mul(a, c), Nat.mul(b, d)) == _ : Nat}
  %Nat.mul_left_comm(c, b, d) : {Nat.mul(Nat.mul(a, c), Nat.mul(b, d)) == Nat.mul(a, _) : Nat}
  Nat.mul_assoc(a, c, Nat.mul(b, d))

# Reduction modulo 17
# -------------------

# mod(a + b) = mod(mod(a) + b): a sum may be reduced before or after.
# Induction in steps of 17; the seventeen base cases compute.
law mod_add_l:
  for +a: Nat
  for +b: Nat
  {N.F.mod(Nat.add(a, b)) == N.F.mod(Nat.add(N.F.mod(a), b)) : Nat}

def mod_add_l(a, b):
  match a:
    case 0n:
      {==}
    case 1n:
      {==}
    case 2n:
      {==}
    case 3n:
      {==}
    case 4n:
      {==}
    case 5n:
      {==}
    case 6n:
      {==}
    case 7n:
      {==}
    case 8n:
      {==}
    case 9n:
      {==}
    case 10n:
      {==}
    case 11n:
      {==}
    case 12n:
      {==}
    case 13n:
      {==}
    case 14n:
      {==}
    case 15n:
      {==}
    case 16n:
      {==}
    case 17n+p:
      mod_add_l(p, b)

# mod(a + b) = mod(a + mod(b))
law mod_add_r:
  for +a: Nat
  for +b: Nat
  {N.F.mod(Nat.add(a, b)) == N.F.mod(Nat.add(a, N.F.mod(b))) : Nat}

def mod_add_r(a, b):
  %Nat.add_comm(N.F.mod(b), a) : {N.F.mod(Nat.add(a, b)) == N.F.mod(_) : Nat}
  %mod_add_l(b, a) : {N.F.mod(Nat.add(a, b)) == _ : Nat}
  %Nat.add_comm(a, b) : {N.F.mod(Nat.add(a, b)) == N.F.mod(_) : Nat}
  {==}

# Reducing twice is reducing once.
law mod_mod:
  for +a: Nat
  {N.F.mod(N.F.mod(a)) == N.F.mod(a) : Nat}

def mod_mod(a):
  %Nat.add_zero_r(a) : {N.F.mod(N.F.mod(a)) == N.F.mod(_) : Nat}
  %Nat.add_zero_r(N.F.mod(a)) : {N.F.mod(_) == N.F.mod(Nat.add(a, 0n)) : Nat}
  Equal.sym(Nat, N.F.mod(Nat.add(a, 0n)), N.F.mod(Nat.add(N.F.mod(a), 0n)), mod_add_l(a, 0n))

# mod(a * b) = mod(a * mod(b)), by induction on a.
law mod_mul_r:
  for +a: Nat
  for +b: Nat
  {N.F.mod(Nat.mul(a, b)) == N.F.mod(Nat.mul(a, N.F.mod(b))) : Nat}

def mod_mul_r(a, b):
  match a:
    case 0n:
      {==}
    case 1n+p:
      %mod_add_l(b, Nat.mul(p, N.F.mod(b))) : {N.F.mod(Nat.add(b, Nat.mul(p, b))) == _ : Nat}
      %Equal.sym(Nat, N.F.mod(Nat.add(b, Nat.mul(p, N.F.mod(b)))), N.F.mod(Nat.add(b, N.F.mod(Nat.mul(p, N.F.mod(b))))), mod_add_r(b, Nat.mul(p, N.F.mod(b)))) : {N.F.mod(Nat.add(b, Nat.mul(p, b))) == _ : Nat}
      %mod_mul_r(p, b) : {N.F.mod(Nat.add(b, Nat.mul(p, b))) == N.F.mod(Nat.add(b, _)) : Nat}
      mod_add_r(b, Nat.mul(p, b))

# mod(a * b) = mod(mod(a) * b)
law mod_mul_l:
  for +a: Nat
  for +b: Nat
  {N.F.mod(Nat.mul(a, b)) == N.F.mod(Nat.mul(N.F.mod(a), b)) : Nat}

def mod_mul_l(a, b):
  %Nat.mul_comm(b, N.F.mod(a)) : {N.F.mod(Nat.mul(a, b)) == N.F.mod(_) : Nat}
  %mod_mul_r(b, a) : {N.F.mod(Nat.mul(a, b)) == _ : Nat}
  %Nat.mul_comm(a, b) : {N.F.mod(Nat.mul(a, b)) == N.F.mod(_) : Nat}
  {==}

# Field laws of Z_17
# ------------------

# (a + b) + c = a + (b + c) in Z_17
law add_assoc:
  for +a: Nat
  for +b: Nat
  for +c: Nat
  {N.F.add(N.F.add(a, b), c) == N.F.add(a, N.F.add(b, c)) : Nat}

def add_assoc(a, b, c):
  %mod_add_l(Nat.add(a, b), c) : {_ == N.F.add(a, N.F.add(b, c)) : Nat}
  %mod_add_r(a, Nat.add(b, c)) : {N.F.mod(Nat.add(Nat.add(a, b), c)) == _ : Nat}
  %Nat.add_assoc(a, b, c) : {N.F.mod(Nat.add(Nat.add(a, b), c)) == N.F.mod(_) : Nat}
  {==}

# a + (b + c) = b + (a + c) in Z_17
law add_left_comm:
  for +a: Nat
  for +b: Nat
  for +c: Nat
  {N.F.add(a, N.F.add(b, c)) == N.F.add(b, N.F.add(a, c)) : Nat}

def add_left_comm(a, b, c):
  %mod_add_r(a, Nat.add(b, c)) : {_ == N.F.add(b, N.F.add(a, c)) : Nat}
  %mod_add_r(b, Nat.add(a, c)) : {N.F.mod(Nat.add(a, Nat.add(b, c))) == _ : Nat}
  %Nat.add_left_comm(a, b, c) : {N.F.mod(Nat.add(a, Nat.add(b, c))) == N.F.mod(_) : Nat}
  {==}

# a + 1 * b = a + b
law add_mul_one:
  for +a: Nat
  for +b: Nat
  {N.F.add(a, N.F.mul(1n, b)) == N.F.add(a, b) : Nat}

def add_mul_one(a, b):
  %Nat.add_zero_r(b) : {N.F.add(a, N.F.mul(1n, b)) == N.F.mod(Nat.add(a, _)) : Nat}
  Equal.sym(Nat, N.F.mod(Nat.add(a, Nat.add(b, 0n))), N.F.mod(Nat.add(a, N.F.mod(Nat.add(b, 0n)))), mod_add_r(a, Nat.add(b, 0n)))

# (a * b) * c = a * (b * c) in Z_17
law mul_assoc:
  for +a: Nat
  for +b: Nat
  for +c: Nat
  {N.F.mul(N.F.mul(a, b), c) == N.F.mul(a, N.F.mul(b, c)) : Nat}

def mul_assoc(a, b, c):
  %mod_mul_l(Nat.mul(a, b), c) : {_ == N.F.mul(a, N.F.mul(b, c)) : Nat}
  %mod_mul_r(a, Nat.mul(b, c)) : {N.F.mod(Nat.mul(Nat.mul(a, b), c)) == _ : Nat}
  %Nat.mul_assoc(a, b, c) : {N.F.mod(Nat.mul(Nat.mul(a, b), c)) == N.F.mod(_) : Nat}
  {==}

# a * (b * c) = b * (a * c) in Z_17
law mul_left_comm:
  for +a: Nat
  for +b: Nat
  for +c: Nat
  {N.F.mul(a, N.F.mul(b, c)) == N.F.mul(b, N.F.mul(a, c)) : Nat}

def mul_left_comm(a, b, c):
  %mod_mul_r(a, Nat.mul(b, c)) : {_ == N.F.mul(b, N.F.mul(a, c)) : Nat}
  %mod_mul_r(b, Nat.mul(a, c)) : {N.F.mod(Nat.mul(a, Nat.mul(b, c))) == _ : Nat}
  %Nat.mul_left_comm(a, b, c) : {N.F.mod(Nat.mul(a, Nat.mul(b, c))) == N.F.mod(_) : Nat}
  {==}

# (a * c) * (b * d) = (a * b) * (c * d)
law mul_medial:
  for +a: Nat
  for +b: Nat
  for +c: Nat
  for +d: Nat
  {N.F.mul(N.F.mul(a, c), N.F.mul(b, d)) == N.F.mul(N.F.mul(a, b), N.F.mul(c, d)) : Nat}

def mul_medial(a, b, c, d):
  %mod_mul_l(Nat.mul(a, c), N.F.mul(b, d)) : {_ == N.F.mul(N.F.mul(a, b), N.F.mul(c, d)) : Nat}
  %mod_mul_r(Nat.mul(a, c), Nat.mul(b, d)) : {_ == N.F.mul(N.F.mul(a, b), N.F.mul(c, d)) : Nat}
  %mod_mul_l(Nat.mul(a, b), N.F.mul(c, d)) : {N.F.mod(Nat.mul(Nat.mul(a, c), Nat.mul(b, d))) == _ : Nat}
  %mod_mul_r(Nat.mul(a, b), Nat.mul(c, d)) : {N.F.mod(Nat.mul(Nat.mul(a, c), Nat.mul(b, d))) == _ : Nat}
  %Nat.mul_medial(a, b, c, d) : {N.F.mod(Nat.mul(Nat.mul(a, c), Nat.mul(b, d))) == N.F.mod(_) : Nat}
  {==}

# y * (a + b) = y * a + y * b, stated in the direction that expands.
law mul_distrib_l:
  for +y: Nat
  for +a: Nat
  for +b: Nat
  {N.F.add(N.F.mul(y, a), N.F.mul(y, b)) == N.F.mul(y, N.F.add(a, b)) : Nat}

def mul_distrib_l(y, a, b):
  %mod_add_l(Nat.mul(y, a), N.F.mul(y, b)) : {_ == N.F.mul(y, N.F.add(a, b)) : Nat}
  %mod_add_r(Nat.mul(y, a), Nat.mul(y, b)) : {_ == N.F.mul(y, N.F.add(a, b)) : Nat}
  %mod_mul_r(y, Nat.add(a, b)) : {N.F.mod(Nat.add(Nat.mul(y, a), Nat.mul(y, b))) == _ : Nat}
  %Nat.mul_distrib_l(y, a, b) : {N.F.mod(Nat.add(Nat.mul(y, a), Nat.mul(y, b))) == N.F.mod(_) : Nat}
  {==}

# 1 * a = a (mod 17)
law mul_one_l:
  for +a: Nat
  {N.F.mod(a) == N.F.mul(1n, a) : Nat}

def mul_one_l(a):
  %Nat.add_zero_r(a) : {N.F.mod(_) == N.F.mul(1n, a) : Nat}
  {==}

# (-y)^2 = y^2: squaring forgets the sign. This is what lets one half-size
# transform serve two outputs.
law neg_sq:
  for +y: Nat
  {N.F.mul(N.F.neg(y), N.F.neg(y)) == N.F.mul(y, y) : Nat}

def neg_sq(y):
  %mul_medial(16n, y, 16n, y) : {_ == N.F.mul(y, y) : Nat}
  %mul_one_l(N.F.mul(y, y)) : {_ == N.F.mul(y, y) : Nat}
  mod_mod(Nat.mul(y, y))

# Powers and roots of unity
# -------------------------

# y^(2n) = (y^2)^n
law pow_sq:
  for +y: Nat
  for +n: Nat
  {N.F.pow(y, Nat.double(n)) == N.F.pow(N.F.mul(y, y), n) : Nat}

def pow_sq(y, n):
  match n:
    case 0n:
      {==}
    case 1n+p:
      %pow_sq(y, p) : {N.F.mul(y, N.F.mul(y, N.F.pow(y, Nat.double(p)))) == N.F.mul(N.F.mul(y, y), _) : Nat}
      %mul_assoc(y, y, N.F.pow(y, Nat.double(p))) : {_ == N.F.mul(N.F.mul(y, y), N.F.pow(y, Nat.double(p))) : Nat}
      {==}

# (w^k)^2 = (w^2)^k
law pow_mul_sq:
  for +w: Nat
  for +k: Nat
  {N.F.mul(N.F.pow(w, k), N.F.pow(w, k)) == N.F.pow(N.F.mul(w, w), k) : Nat}

def pow_mul_sq(w, k):
  match k:
    case 0n:
      {==}
    case 1n+p:
      %pow_mul_sq(w, p) : {N.F.mul(N.F.mul(w, N.F.pow(w, p)), N.F.mul(w, N.F.pow(w, p))) == N.F.mul(N.F.mul(w, w), _) : Nat}
      %mul_medial(w, N.F.pow(w, p), w, N.F.pow(w, p)) : {_ == N.F.mul(N.F.mul(w, w), N.F.mul(N.F.pow(w, p), N.F.pow(w, p))) : Nat}
      {==}

# A power is already reduced: mod(w^k) = w^k.
law pow_canon:
  for +w: Nat
  for +k: Nat
  {N.F.mod(N.F.pow(w, k)) == N.F.pow(w, k) : Nat}

def pow_canon(w, k):
  match k:
    case 0n:
      {==}
    case 1n+p:
      mod_mod(Nat.mul(w, N.F.pow(w, p)))

# w^m * w^k = w^(k + m)
law pow_add:
  for +w: Nat
  for +k: Nat
  for +m: Nat
  {N.F.mul(N.F.pow(w, m), N.F.pow(w, k)) == N.F.pow(w, Nat.add(k, m)) : Nat}

def pow_add(w, k, m):
  match k:
    case 0n:
      %Nat.mul_one_r(N.F.pow(w, m)) : {N.F.mod(_) == N.F.pow(w, m) : Nat}
      pow_canon(w, m)
    case 1n+p:
      %pow_add(w, p, m) : {N.F.mul(N.F.pow(w, m), N.F.mul(w, N.F.pow(w, p))) == N.F.mul(w, _) : Nat}
      mul_left_comm(N.F.pow(w, m), w, N.F.pow(w, p))

# A half turn is a sign flip: if w^half = -1 then w^(k + half) = -(w^k).
law pow_half_turn:
  for +w: Nat
  for +half: Nat
  for h: {N.F.pow(w, half) == 16n : Nat}
  for +k: Nat
  {N.F.neg(N.F.pow(w, k)) == N.F.pow(w, Nat.add(k, half)) : Nat}

def pow_half_turn(w, half, h, k):
  %pow_add(w, k, half) : {N.F.neg(N.F.pow(w, k)) == _ : Nat}
  %h : {N.F.mul(_, N.F.pow(w, k)) == N.F.mul(N.F.pow(w, half), N.F.pow(w, k)) : Nat}
  {==}

# If w^(2 * half) = -1 then (w^2)^half = -1: the hypothesis passes down.
law root_sq:
  for +w: Nat
  for +half: Nat
  for h: {N.F.pow(w, Nat.double(half)) == 16n : Nat}
  {N.F.pow(N.F.mul(w, w), half) == 16n : Nat}

def root_sq(w, half, h):
  %pow_sq(w, half) : {_ == 16n : Nat}
  h

# Reordering sums
# ---------------

# a + (b + (x + y)) = (a + x) + (b + y)
law interleave:
  for +a: Nat
  for +x: Nat
  for +b: Nat
  for +y: Nat
  {N.F.add(a, N.F.add(b, N.F.add(x, y))) == N.F.add(N.F.add(a, x), N.F.add(b, y)) : Nat}

def interleave(a, x, b, y):
  %add_left_comm(x, b, y) : {N.F.add(a, _) == N.F.add(N.F.add(a, x), N.F.add(b, y)) : Nat}
  %add_assoc(a, x, N.F.add(b, y)) : {_ == N.F.add(N.F.add(a, x), N.F.add(b, y)) : Nat}
  {==}

# t0 + t1 + t2 + t3 = (t0 + t2) + (t1 + t3)
law shuffle4:
  for +t0: Nat
  for +t1: Nat
  for +t2: Nat
  for +t3: Nat
  {N.F.add(t0, N.F.add(t1, N.F.add(t2, t3))) == N.F.add(N.F.add(t0, t2), N.F.add(t1, t3)) : Nat}

def shuffle4(t0, t1, t2, t3):
  interleave(t0, t2, t1, t3)

# t0 + t1 + ... + t7 = (t0 + t2 + t4 + t6) + (t1 + t3 + t5 + t7)
law shuffle8:
  for +t0: Nat
  for +t1: Nat
  for +t2: Nat
  for +t3: Nat
  for +t4: Nat
  for +t5: Nat
  for +t6: Nat
  for +t7: Nat
  {N.F.add(t0, N.F.add(t1, N.F.add(t2, N.F.add(t3, N.F.add(t4, N.F.add(t5, N.F.add(t6, t7)))))))
    == N.F.add(N.F.add(t0, N.F.add(t2, N.F.add(t4, t6))), N.F.add(t1, N.F.add(t3, N.F.add(t5, t7)))) : Nat}

def shuffle8(t0, t1, t2, t3, t4, t5, t6, t7):
  %interleave(t0, N.F.add(t2, N.F.add(t4, t6)), t1, N.F.add(t3, N.F.add(t5, t7))) : {N.F.add(t0, N.F.add(t1, N.F.add(t2, N.F.add(t3, N.F.add(t4, N.F.add(t5, N.F.add(t6, t7))))))) == _ : Nat}
  %interleave(t2, N.F.add(t4, t6), t3, N.F.add(t5, t7)) : {N.F.add(t0, N.F.add(t1, N.F.add(t2, N.F.add(t3, N.F.add(t4, N.F.add(t5, N.F.add(t6, t7))))))) == N.F.add(t0, N.F.add(t1, _)) : Nat}
  %interleave(t4, t6, t5, t7) : {N.F.add(t0, N.F.add(t1, N.F.add(t2, N.F.add(t3, N.F.add(t4, N.F.add(t5, N.F.add(t6, t7))))))) == N.F.add(t0, N.F.add(t1, N.F.add(t2, N.F.add(t3, _)))) : Nat}
  {==}
