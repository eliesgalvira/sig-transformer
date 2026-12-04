#!/usr/bin/env node
// ic-reduction-compare.mjs
// ========================
// Runs the programs in variant3-taelin-superposition.hvm on a small reference
// reducer for the Interaction Calculus, checks that every variant returns the
// same eight numbers as an independent JavaScript oracle, and reports how
// many interactions each one took.
//
// What this is. A lazy graph reducer with labelled superpositions (SUP) and
// duplications (DUP), following the interaction rules documented for HVM4 in
// docs/hvm/interactions/*.md (HigherOrderCO/HVM4, commit 6defdfc). It parses
// the subset of docs/hvm/syntax.md that the .hvm file uses.
//
// What this is not. It is not HVM4. No native HVM4 binary was available, so
// none of the numbers below were produced by it, and they should not be read
// as HVM4 performance. Interaction counts depend on details this reducer may
// not share with the real runtime (how references unfold, how lets are
// encoded, evaluation order under laziness). The arithmetic counts, one per
// OP2-NUM-NUM interaction, are a property of the term graph and are the
// numbers to compare. Every report carries
//   "runtime": "reference-ic-evaluator", "hvm4_native_available": false.
//
// Usage:
//   node ic-reduction-compare.mjs            verify, print a table, write ic-reduction-compare.json
//   node ic-reduction-compare.mjs --check    verify and fail if the JSON on disk is stale
//   node ic-reduction-compare.mjs --json     verify and print the JSON only
//
// Zero dependencies. Exit code 0 only if every check passes.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { N, NAMED_VECTORS, OMEGA, P, bitReversedOrder, dftDirect, makeRng, nttRadix2, powersOf, randomVector, sameVector } from "./oracle.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const HVM_SOURCE = "variant3-taelin-superposition.hvm";
export const REPORT_FILE = "ic-reduction-compare.json";

// ---------------------------------------------------------------------------
// Parser: the subset of HVM4 surface syntax used by the .hvm file
// ---------------------------------------------------------------------------
//
// Static terms (the "book"):
//   var  {b}                 a lambda-bound variable; b is the binder
//   dp   {d, side}           x₀ / x₁ of a dup binder d
//   lam  {b, body}           λx. body
//   app  {f, a}              f(a)
//   sup  {lab, a, b}         &L{a, b}
//   dup  {d, lab, val, body} !x&L = val; body
//   num  {v}   op {op, a, b}   ctr {name, args}   ref {name}   era
//   mat  {name, then, else}  λ{#name: then; else}

const NAME = /[_A-Za-z0-9$]/;

function tokenize(src) {
  const tokens = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (/\s/.test(c)) { i++; continue; }
    if (c === "/" && src[i + 1] === "/") { while (i < src.length && src[i] !== "\n") i++; continue; }
    if (NAME.test(c)) {
      let j = i;
      while (j < src.length && NAME.test(src[j])) j++;
      const text = src.slice(i, j);
      tokens.push(/^[0-9]+$/.test(text) ? { t: "num", v: Number(text) } : { t: "name", v: text });
      i = j;
      continue;
    }
    if (c === "<" && src[i + 1] === ">") { tokens.push({ t: "<>" }); i += 2; continue; }
    if (c === "[" && src[i + 1] === "]") { tokens.push({ t: "[]" }); i += 2; continue; }
    if ("@&λ.,;{}()[]#!=+-*%₀₁:".includes(c)) { tokens.push({ t: c }); i++; continue; }
    throw new Error(`hvm parse: unexpected character ${JSON.stringify(c)} at offset ${i}`);
  }
  tokens.push({ t: "eof" });
  return tokens;
}

const PRECEDENCE = { "*": 7, "%": 7, "+": 6, "-": 6 };

export function parseBook(src) {
  const toks = tokenize(src);
  let pos = 0;
  let freshLabels = 0;
  const peek = (k = 0) => toks[pos + k];
  const next = () => toks[pos++];
  const expect = (t) => {
    const tok = next();
    if (tok.t !== t) throw new Error(`hvm parse: expected ${t}, found ${tok.t}${tok.v === undefined ? "" : " " + tok.v} (token ${pos - 1})`);
    return tok;
  };
  const accept = (t) => (peek().t === t ? (next(), true) : false);
  const freshLabel = () => `$${freshLabels++}`; // labels for dups written without one

  // scope: a stack of { name, kind: "lam" | "clone" | "dup", ... }
  const scope = [];
  const lookup = (name) => {
    for (let i = scope.length - 1; i >= 0; i--) if (scope[i].name === name) return scope[i];
    throw new Error(`hvm parse: unbound variable ${name}`);
  };

  // A cloned binder (λ&x or !&x) with n uses becomes n - 1 nested dups with
  // fresh labels, as syntax.md specifies:
  //   body[x, x, x]  =>  !d0& = x; !d1& = d0₁; body[d0₀, d1₀, d1₁]
  function closeClone(entry, body) {
    const uses = entry.uses;
    if (uses.length === 0) return body;
    if (uses.length === 1) { Object.assign(uses[0], { k: "var", b: entry.b }); return body; }
    const dups = [];
    for (let i = 0; i < uses.length - 1; i++) dups.push({ id: Symbol("d") });
    uses.forEach((use, i) => {
      if (i < uses.length - 1) Object.assign(use, { k: "dp", d: dups[i], side: 0 });
      else Object.assign(use, { k: "dp", d: dups[i - 1], side: 1 });
    });
    let out = body;
    for (let i = dups.length - 1; i >= 0; i--) {
      const val = i === 0 ? { k: "var", b: entry.b } : { k: "dp", d: dups[i - 1], side: 1 };
      out = { k: "dup", d: dups[i], lab: freshLabel(), val, body: out };
    }
    return out;
  }

  function parseTerm() { return parseInfix(0); }

  function parseInfix(minPrec) {
    let left = parsePostfix();
    for (;;) {
      const op = peek().t;
      const prec = PRECEDENCE[op];
      if (prec === undefined || prec < minPrec) return left;
      next();
      const right = parseInfix(prec + 1); // left-associative
      left = { k: "op", op, a: left, b: right };
    }
  }

  function parsePostfix() {
    let term = parseAtom();
    while (peek().t === "(") {
      next();
      while (peek().t !== ")") {
        term = { k: "app", f: term, a: parseTerm() };
        if (!accept(",")) accept(";");
      }
      expect(")");
    }
    return term;
  }

  function parseBinder() {
    const clone = accept("&");
    return { name: expect("name").v, clone };
  }

  // λx. body, with x possibly cloned. `rest` parses what follows the binder.
  function withLambda(binder, rest) {
    const b = { id: Symbol(binder.name) };
    const entry = binder.clone ? { name: binder.name, kind: "clone", b, uses: [] } : { name: binder.name, kind: "lam", b };
    scope.push(entry);
    let body = rest();
    scope.pop();
    if (binder.clone) body = closeClone(entry, body);
    return { k: "lam", b, body };
  }

  function parseLambdaBinders() {
    const binder = parseBinder();
    return withLambda(binder, () => {
      if (accept(",")) return parseLambdaBinders();
      expect(".");
      return parseTerm();
    });
  }

  function parseMatch() {
    // λ{ pat: term; pat: term; ... }   desugars right-nested, default last
    const cases = [];
    let fallback = { k: "era" };
    while (peek().t !== "}") {
      let name = null;
      if (accept("#")) name = expect("name").v;
      else if (accept("[]")) name = "Nil";
      else if (accept("<>")) name = "Con";
      else if (peek().t === "name" && peek().v === "_") { next(); expect(":"); fallback = parseTerm(); accept(";"); accept(","); break; }
      else throw new Error(`hvm parse: unsupported match pattern at token ${pos}`);
      expect(":");
      cases.push({ name, then: parseTerm() });
      if (!accept(";")) accept(",");
    }
    expect("}");
    let out = fallback;
    for (let i = cases.length - 1; i >= 0; i--) out = { k: "mat", name: cases[i].name, then: cases[i].then, else: out };
    return out;
  }

  function parseBang() {
    // after "!"
    if (peek().t === "&" && (peek(1).t === "{" || (peek(1).t === "name" && peek(2).t === "{"))) {
      // ! &L{a, b} = v; body      dup, binding each side as a plain name
      next();
      const lab = peek().t === "name" ? next().v : freshLabel();
      expect("{");
      const first = expect("name").v;
      if (!accept(",")) accept(";");
      const second = expect("name").v;
      expect("}");
      expect("=");
      const val = parseTerm();
      if (!accept(";")) accept(",");
      const d = { id: Symbol("d") };
      scope.push({ name: first, kind: "side", d, side: 0 }, { name: second, kind: "side", d, side: 1 });
      const body = parseTerm();
      scope.pop(); scope.pop();
      return { k: "dup", d, lab, val, body };
    }
    const binder = parseBinder();
    if (accept("&")) {
      // !x&L = v; body      dup, referenced as x₀ and x₁
      if (binder.clone) throw new Error("hvm parse: cloned dup binders are not supported here");
      const lab = peek().t === "name" ? next().v : freshLabel();
      expect("=");
      const val = parseTerm();
      if (!accept(";")) accept(",");
      const d = { id: Symbol("d") };
      scope.push({ name: binder.name, kind: "dup", d });
      const body = parseTerm();
      scope.pop();
      return { k: "dup", d, lab, val, body };
    }
    // !x = v; body      let, which is ((λx. body) v)
    expect("=");
    const val = parseTerm();
    if (!accept(";")) accept(",");
    const lam = withLambda(binder, parseTerm);
    return { k: "app", f: lam, a: val };
  }

  function parseAtom() {
    const tok = next();
    switch (tok.t) {
      case "num": return { k: "num", v: tok.v };
      case "@": return { k: "ref", name: expect("name").v };
      case "(": { const t = parseTerm(); expect(")"); return t; }
      case "#": {
        const name = expect("name").v;
        const args = [];
        if (accept("{")) {
          while (peek().t !== "}") { args.push(parseTerm()); if (!accept(",")) accept(";"); }
          expect("}");
        }
        return { k: "ctr", name, args };
      }
      case "[]": return { k: "ctr", name: "Nil", args: [] };
      case "[": {
        const items = [];
        while (peek().t !== "]") { items.push(parseTerm()); if (!accept(",")) accept(";"); }
        expect("]");
        return items.reduceRight((tail, head) => ({ k: "ctr", name: "Con", args: [head, tail] }), { k: "ctr", name: "Nil", args: [] });
      }
      case "&": {
        const lab = expect("name").v;
        expect("{");
        const a = parseTerm();
        if (!accept(",")) accept(";");
        const b = parseTerm();
        accept(","); accept(";");
        expect("}");
        return { k: "sup", lab, a, b };
      }
      case "λ":
        if (accept("{")) return parseMatch();
        return parseLambdaBinders();
      case "!": return parseBang();
      case "name": {
        const entry = lookup(tok.v);
        if (entry.kind === "lam") return { k: "var", b: entry.b };
        if (entry.kind === "clone") { const use = { k: "pending" }; entry.uses.push(use); return use; }
        if (entry.kind === "side") return { k: "dp", d: entry.d, side: entry.side };
        // a dup binder needs its subscript
        if (accept("₀")) return { k: "dp", d: entry.d, side: 0 };
        if (accept("₁")) return { k: "dp", d: entry.d, side: 1 };
        throw new Error(`hvm parse: dup variable ${tok.v} needs ₀ or ₁`);
      }
      default:
        throw new Error(`hvm parse: unexpected token ${tok.t} (token ${pos - 1})`);
    }
  }

  const book = new Map();
  while (peek().t !== "eof") {
    expect("@");
    const name = expect("name").v;
    expect("=");
    if (book.has(name)) throw new Error(`hvm parse: duplicate definition @${name}`);
    book.set(name, parseTerm());
  }
  return book;
}

// ---------------------------------------------------------------------------
// Reducer
// ---------------------------------------------------------------------------
//
// Runtime terms are mutable objects:
//   VAR {lam}            resolves to lam.subst once the lambda is applied
//   LAM {body, subst}    APP {f, a}    SUP {lab, a, b}    NUM {v}
//   OP2 {op, a, b}       CTR {name, args}    MAT {name, then, else}    ERA
//   DP0 / DP1 {dup}      the two sides of a dup node {lab, val, done, r0, r1}
//
// A dup node is the only place where a value is shared. Its `val` is reduced
// to weak head normal form once, on first demand from either side, and the
// interaction leaves one result for each side. That single reduction, shared
// by both sides, is what "sharing" means everywhere below.

export const RULES = [
  "APP-LAM", "APP-SUP", "APP-MAT-CTR", "APP-MAT-SUP", "APP-ERA",
  "DUP-SUP-ANNIHILATE", "DUP-SUP-COMMUTE", "DUP-NUM", "DUP-CTR", "DUP-LAM", "DUP-MAT", "DUP-ERA",
  "OP2-SUP", "OP2-NUM-SUP", "OP2-NUM-NUM",
];

const ARITH = {
  "+": (a, b) => a + b,
  "-": (a, b) => a - b,
  "*": (a, b) => a * b,
  "%": (a, b) => a % b,
};

export class Reducer {
  constructor(book) {
    this.book = book;
    this.reset();
  }

  reset() {
    this.rules = Object.fromEntries(RULES.map((r) => [r, 0]));
    this.arith = { "+": 0, "-": 0, "*": 0, "%": 0 };
    this.refs = 0; // reference unfoldings: bookkeeping, not interactions
  }

  hit(rule) { this.rules[rule]++; }

  // Instantiate a static term, giving every binder a fresh runtime identity.
  inst(term, env) {
    switch (term.k) {
      case "num": return { tag: "NUM", v: term.v };
      case "era": return { tag: "ERA" };
      case "ref": return { tag: "REF", name: term.name };
      case "var": return { tag: "VAR", lam: env.get(term.b) };
      case "dp": return { tag: term.side === 0 ? "DP0" : "DP1", dup: env.get(term.d) };
      case "lam": {
        const lam = { tag: "LAM", body: null, subst: null };
        env.set(term.b, lam);
        lam.body = this.inst(term.body, env);
        return lam;
      }
      case "app": return { tag: "APP", f: this.inst(term.f, env), a: this.inst(term.a, env) };
      case "sup": return { tag: "SUP", lab: term.lab, a: this.inst(term.a, env), b: this.inst(term.b, env) };
      case "op": return { tag: "OP2", op: term.op, a: this.inst(term.a, env), b: this.inst(term.b, env) };
      case "ctr": return { tag: "CTR", name: term.name, args: term.args.map((a) => this.inst(a, env)) };
      case "mat": return { tag: "MAT", name: term.name, then: this.inst(term.then, env), else: this.inst(term.else, env) };
      case "dup": {
        const dup = this.newDup(term.lab, null);
        env.set(term.d, dup);
        dup.val = this.inst(term.val, env);
        return this.inst(term.body, env);
      }
      default: throw new Error(`reducer: cannot instantiate ${term.k}`);
    }
  }

  newDup(lab, val) { return { lab, val, done: false, r0: null, r1: null }; }

  // Weak head normal form.
  whnf(term) {
    for (;;) {
      switch (term.tag) {
        case "NUM": case "SUP": case "LAM": case "CTR": case "MAT": case "ERA":
          return term;

        case "REF": {
          const def = this.book.get(term.name);
          if (!def) throw new Error(`reducer: undefined reference @${term.name}`);
          this.refs++;
          term = this.inst(def, new Map());
          continue;
        }

        case "VAR": {
          if (term.lam.subst === null) throw new Error("reducer: a variable was used before its lambda was applied");
          term = term.lam.subst;
          continue;
        }

        case "APP": {
          const f = this.whnf(term.f);
          if (f.tag === "LAM") {
            // (λx. body) a  ~>  body[x := a]
            this.hit("APP-LAM");
            f.subst = term.a;
            term = f.body;
            continue;
          }
          if (f.tag === "SUP") {
            // (&L{f, g} a)  ~>  !A &L = a; &L{(f A₀), (g A₁)}
            this.hit("APP-SUP");
            const d = this.newDup(f.lab, term.a);
            return { tag: "SUP", lab: f.lab, a: { tag: "APP", f: f.a, a: { tag: "DP0", dup: d } }, b: { tag: "APP", f: f.b, a: { tag: "DP1", dup: d } } };
          }
          if (f.tag === "MAT") {
            const scrut = this.whnf(term.a);
            if (scrut.tag === "CTR") {
              // (λ{#K: h; m} #K{a, b})  ~>  (h a b)       on a match
              // (λ{#K: h; m} #L{a, b})  ~>  (m #L{a, b})  otherwise
              this.hit("APP-MAT-CTR");
              if (scrut.name === f.name) term = scrut.args.reduce((acc, arg) => ({ tag: "APP", f: acc, a: arg }), f.then);
              else term = { tag: "APP", f: f.else, a: scrut };
              continue;
            }
            if (scrut.tag === "SUP") {
              // (λ{#K: h; m} &L{a, b})  ~>  !H &L = h; !M &L = m; &L{(λ{#K: H₀; M₀} a), (λ{#K: H₁; M₁} b)}
              this.hit("APP-MAT-SUP");
              const dh = this.newDup(scrut.lab, f.then);
              const dm = this.newDup(scrut.lab, f.else);
              const side = (tag, arg) => ({ tag: "APP", f: { tag: "MAT", name: f.name, then: { tag, dup: dh }, else: { tag, dup: dm } }, a: arg });
              return { tag: "SUP", lab: scrut.lab, a: side("DP0", scrut.a), b: side("DP1", scrut.b) };
            }
            if (scrut.tag === "ERA") { this.hit("APP-ERA"); return scrut; }
            throw new Error(`reducer: cannot match on ${scrut.tag}`);
          }
          if (f.tag === "ERA") { this.hit("APP-ERA"); return f; }
          throw new Error(`reducer: cannot apply ${f.tag}`);
        }

        case "OP2": {
          const a = this.whnf(term.a);
          if (a.tag === "SUP") {
            // (&L{a, b} op y)  ~>  !Y &L = y; &L{(a op Y₀), (b op Y₁)}
            this.hit("OP2-SUP");
            const d = this.newDup(a.lab, term.b);
            return { tag: "SUP", lab: a.lab, a: { tag: "OP2", op: term.op, a: a.a, b: { tag: "DP0", dup: d } }, b: { tag: "OP2", op: term.op, a: a.b, b: { tag: "DP1", dup: d } } };
          }
          if (a.tag !== "NUM") throw new Error(`reducer: operator ${term.op} applied to ${a.tag}`);
          const b = this.whnf(term.b);
          if (b.tag === "SUP") {
            // (x op &L{a, b})  ~>  !X &L = x; &L{(X₀ op a), (X₁ op b)}
            this.hit("OP2-NUM-SUP");
            const d = this.newDup(b.lab, a);
            return { tag: "SUP", lab: b.lab, a: { tag: "OP2", op: term.op, a: { tag: "DP0", dup: d }, b: b.a }, b: { tag: "OP2", op: term.op, a: { tag: "DP1", dup: d }, b: b.b } };
          }
          if (b.tag !== "NUM") throw new Error(`reducer: operator ${term.op} applied to ${b.tag}`);
          // (a op b)  ~>  the number. The only place arithmetic happens.
          this.hit("OP2-NUM-NUM");
          this.arith[term.op]++;
          const v = ARITH[term.op](a.v, b.v);
          if (!Number.isInteger(v) || v < 0) throw new Error(`reducer: arithmetic left the naturals: ${a.v} ${term.op} ${b.v}`);
          return { tag: "NUM", v };
        }

        case "DP0": case "DP1": {
          const d = term.dup;
          if (!d.done) this.interactDup(d);
          term = term.tag === "DP0" ? d.r0 : d.r1;
          continue;
        }

        default:
          throw new Error(`reducer: unknown term ${term.tag}`);
      }
    }
  }

  // !X &L = val: reduce val once and leave a result for each side.
  interactDup(d) {
    const v = this.whnf(d.val);
    d.val = v;
    const sides = (val) => { const sub = this.newDup(d.lab, val); return [{ tag: "DP0", dup: sub }, { tag: "DP1", dup: sub }]; };
    switch (v.tag) {
      case "SUP":
        if (v.lab === d.lab) {
          // same label: the pair comes apart. X₀ <- a, X₁ <- b
          this.hit("DUP-SUP-ANNIHILATE");
          d.r0 = v.a;
          d.r1 = v.b;
        } else {
          // different labels: they pass through each other.
          // X₀ <- &R{A₀, B₀}, X₁ <- &R{A₁, B₁} with !A &L = a; !B &L = b
          this.hit("DUP-SUP-COMMUTE");
          const [a0, a1] = sides(v.a);
          const [b0, b1] = sides(v.b);
          d.r0 = { tag: "SUP", lab: v.lab, a: a0, b: b0 };
          d.r1 = { tag: "SUP", lab: v.lab, a: a1, b: b1 };
        }
        break;
      case "NUM":
        // a number is copied; no arithmetic is repeated
        this.hit("DUP-NUM");
        d.r0 = v;
        d.r1 = { tag: "NUM", v: v.v };
        break;
      case "CTR": {
        this.hit("DUP-CTR");
        const pairs = v.args.map(sides);
        d.r0 = { tag: "CTR", name: v.name, args: pairs.map((p) => p[0]) };
        d.r1 = { tag: "CTR", name: v.name, args: pairs.map((p) => p[1]) };
        break;
      }
      case "MAT": {
        this.hit("DUP-MAT");
        const [t0, t1] = sides(v.then);
        const [e0, e1] = sides(v.else);
        d.r0 = { tag: "MAT", name: v.name, then: t0, else: e0 };
        d.r1 = { tag: "MAT", name: v.name, then: t1, else: e1 };
        break;
      }
      case "LAM": {
        // F₀ <- λ$x0. G₀, F₁ <- λ$x1. G₁, x <- &L{$x0, $x1}, !G &L = body
        this.hit("DUP-LAM");
        const l0 = { tag: "LAM", body: null, subst: null };
        const l1 = { tag: "LAM", body: null, subst: null };
        v.subst = { tag: "SUP", lab: d.lab, a: { tag: "VAR", lam: l0 }, b: { tag: "VAR", lam: l1 } };
        const [g0, g1] = sides(v.body);
        l0.body = g0;
        l1.body = g1;
        d.r0 = l0;
        d.r1 = l1;
        break;
      }
      case "ERA":
        this.hit("DUP-ERA");
        d.r0 = v;
        d.r1 = v;
        break;
      default:
        throw new Error(`reducer: cannot duplicate ${v.tag}`);
    }
    d.done = true;
  }

  // Full normal form of a first-order result: numbers, constructors and
  // superpositions all the way down.
  normal(term) {
    const t = this.whnf(term);
    if (t.tag === "SUP") { t.a = this.normal(t.a); t.b = this.normal(t.b); }
    else if (t.tag === "CTR") t.args = t.args.map((a) => this.normal(a));
    else if (t.tag !== "NUM") throw new Error(`reducer: result is not first-order (${t.tag})`);
    return t;
  }

  // Apply a book function to already-built runtime arguments and normalise.
  run(name, args) {
    this.reset();
    const call = args.reduce((acc, arg) => ({ tag: "APP", f: acc, a: arg }), { tag: "REF", name });
    const result = this.normal(call);
    const interactions = RULES.reduce((sum, r) => sum + this.rules[r], 0);
    return { result, stats: { interactions, rules: { ...this.rules }, arithmetic: { ...this.arith }, reference_unfoldings: this.refs } };
  }
}

// ---------------------------------------------------------------------------
// Building inputs and reading results back
// ---------------------------------------------------------------------------

const num = (v) => ({ tag: "NUM", v });
const ctr = (name, ...args) => ({ tag: "CTR", name, args });

function listTerm(xs) {
  return xs.reduceRight((tail, head) => ctr("Con", num(head), tail), ctr("Nil"));
}

// The parity tree: #Node{evens, odds}, down to #Leaf.
function parityTree(xs) {
  if (xs.length === 1) return ctr("Leaf", num(xs[0]));
  return ctr("Node", parityTree(xs.filter((_, i) => i % 2 === 0)), parityTree(xs.filter((_, i) => i % 2 === 1)));
}

function readList(term) {
  const out = [];
  for (let t = term; t.name === "Con"; t = t.args[1]) {
    if (t.args[0].tag !== "NUM") throw new Error("readback: list element is not a number");
    out.push(t.args[0].v);
  }
  return out;
}

// Read one branch of a superposed result: at each SUP take the side chosen
// for its label. This is a readback of a normal form, not a reduction, so it
// is not counted. (HVM4's -C collapse mode does this by cloning.)
function pick(term, choice) {
  let t = term;
  while (t.tag === "SUP") {
    if (!(t.lab in choice)) throw new Error(`readback: unexpected label ${t.lab}`);
    t = choice[t.lab] === 0 ? t.a : t.b;
  }
  if (t.tag !== "NUM") throw new Error("readback: branch is not a number");
  return t.v;
}

// Labels A, B, C carry the bits of k from high to low.
function collapse(term) {
  return Array.from({ length: N }, (_, k) => pick(term, { A: (k >> 2) & 1, B: (k >> 1) & 1, C: k & 1 }));
}

// The label nesting of a normal form, outermost first, e.g. "A>B>C".
function shapeOf(term) {
  const labels = [];
  for (let t = term; t.tag === "SUP"; t = t.a) labels.push(t.lab);
  return labels.join(">");
}

// ---------------------------------------------------------------------------
// The comparison
// ---------------------------------------------------------------------------

const log2N = Math.log2(N);

export const VARIANTS = [
  {
    id: "variant1-direct",
    entry: "v1",
    title: "Variant 1: direct evaluation",
    summary: "Horner's rule at each of the 8 roots, one root at a time. Nothing is shared between roots.",
    input: "list",
    output: "list",
    expected_multiplications: { formula: "N^2", value: N * N },
  },
  {
    id: "variant2-cooley-tukey",
    entry: "v2",
    title: "Variant 2: radix-2 Cooley-Tukey",
    summary: "Explicit butterflies. Each product w^k * O_k is computed once and used for two outputs.",
    input: "tree",
    output: "list",
    expected_multiplications: { formula: "(N/2) * log2(N)", value: (N / 2) * log2N },
  },
  {
    id: "variant3-superposition",
    entry: "v3",
    title: "Variant 3: superposed roots, tower of squares",
    summary: "p(x) = even(x^2) + x * odd(x^2), evaluated once on a superposition of all 8 roots. The squares are supplied with one label fewer per level.",
    input: "tree",
    output: "superposition",
    expected_multiplications: { formula: "N * log2(N)", value: N * log2N },
  },
  {
    id: "variant3-superposition-inline",
    entry: "v3_inline",
    title: "Variant 3 (inline tower)",
    summary: "The same, with each square computed inside the evaluator after projecting the positive branch out of the sign superposition.",
    input: "tree",
    output: "superposition",
    expected_multiplications: { formula: "N * log2(N) + N * (log2(N) - 1) / 2", value: N * log2N + (N * (log2N - 1)) / 2 },
  },
  {
    id: "variant3-control-no-tower",
    entry: "v3_control",
    title: "Control: superposed roots, squares computed as x * x",
    summary: "The same evaluator without the tower. x * x keeps every label, so nothing is shared.",
    input: "tree",
    output: "superposition",
    expected_multiplications: { formula: "N * (N - 1) + N * (N/2 - 1)", value: N * (N - 1) + N * (N / 2 - 1) },
  },
];

function runVariant(reducer, variant, input) {
  const arg = variant.input === "list" ? listTerm(input) : parityTree(input);
  const { result, stats } = reducer.run(variant.entry, [arg]);
  const output = variant.output === "list" ? readList(result) : collapse(result);
  const shape = variant.output === "list" ? "list" : shapeOf(result);
  return { output, stats, shape };
}

const sameStats = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export function runComparison({ randomCount = 300, seed = 0x17b2ee } = {}) {
  const source = fs.readFileSync(path.join(HERE, HVM_SOURCE), "utf8");
  const book = parseBook(source);
  const reducer = new Reducer(book);
  const failures = [];

  // 1. Every variant, on every vector, equals both oracles.
  const rng = makeRng(seed);
  const vectors = [
    ...NAMED_VECTORS.map((v) => ({ name: v.name, input: v.input })),
    ...Array.from({ length: randomCount }, (_, i) => ({ name: `random-${i}`, input: randomVector(rng) })),
  ];
  const statsByVariant = new Map();
  const examples = [];
  for (const vector of vectors) {
    const direct = dftDirect(vector.input);
    const radix2 = nttRadix2(vector.input);
    if (!sameVector(direct, radix2)) failures.push(`${vector.name}: the two JavaScript oracles disagree`);
    const outputs = {};
    for (const variant of VARIANTS) {
      const { output, stats, shape } = runVariant(reducer, variant, vector.input);
      outputs[variant.id] = output;
      if (!sameVector(output, direct)) failures.push(`${vector.name}: ${variant.id} returned [${output}], expected [${direct}]`);
      const seen = statsByVariant.get(variant.id);
      if (!seen) statsByVariant.set(variant.id, { stats, shape });
      else if (!sameStats(seen.stats, stats) || seen.shape !== shape) failures.push(`${vector.name}: ${variant.id} took a different number of interactions than on earlier vectors`);
    }
    if (!vector.name.startsWith("random-")) examples.push({ name: vector.name, input: vector.input, expected: direct, outputs, all_agree: VARIANTS.every((v) => sameVector(outputs[v.id], direct)) });
  }

  // 2. @main in the .hvm file is the ramp, and collapses to the expected numbers.
  reducer.reset();
  const main = collapse(reducer.normal({ tag: "REF", name: "main" }));
  const mainExpected = dftDirect([1, 2, 3, 4, 5, 6, 7, 8]);
  if (!sameVector(main, mainExpected)) failures.push(`@main returned [${main}], expected [${mainExpected}]`);

  // 3. The measured multiplication counts are the predicted ones.
  const variants = VARIANTS.map((variant) => {
    const { stats, shape } = statsByVariant.get(variant.id);
    const mul = stats.arithmetic["*"];
    if (mul !== variant.expected_multiplications.value) failures.push(`${variant.id}: ${mul} multiplications, predicted ${variant.expected_multiplications.value}`);
    return {
      id: variant.id,
      title: variant.title,
      summary: variant.summary,
      hvm_entry: `@${variant.entry}`,
      input_encoding: variant.input === "list" ? "list of coefficients in natural order" : "parity tree, coefficients at the leaves in bit-reversed order",
      result_shape: shape,
      arithmetic: {
        multiplications: mul,
        additions: stats.arithmetic["+"],
        subtractions: stats.arithmetic["-"],
        reductions_mod_17: stats.arithmetic["%"],
        total: stats.rules["OP2-NUM-NUM"],
      },
      predicted_multiplications: variant.expected_multiplications,
      interactions: { total: stats.interactions, by_rule: stats.rules },
      reference_unfoldings: stats.reference_unfoldings,
    };
  });

  // 4. The tower really is a tower: squaring each level gives the next, label by label.
  const tower = towerCheck(book, failures);

  const report = {
    schema_version: "1.0.0",
    runtime: "reference-ic-evaluator",
    hvm4_native_available: false,
    disclaimer: "Counts come from the reference reducer in ic-reduction-compare.mjs, not from HVM4. No native HVM4 run was made. Interaction totals depend on reducer details and are not HVM4 statistics; arithmetic counts are a property of the term graph.",
    hvm_source: HVM_SOURCE,
    interaction_rules_reference: "HigherOrderCO/HVM4 docs/hvm/interactions (commit 6defdfc7dae2a3cca5dd6e74ed0612385b5646a8)",
    field: { p: P, n: N, omega: OMEGA, omega_powers: powersOf(OMEGA) },
    counting: {
      interaction: "One application of a rule listed in by_rule. Unfolding a @reference and reading a normal form back are not interactions.",
      arithmetic: "One OP2-NUM-NUM interaction per machine operation, split by operator. A field multiplication is one * and one % 17.",
      evaluation: "Lazy, to full normal form of the result. Counts are the same for every input vector, because no rule depends on the value of a number.",
    },
    verification: {
      vectors_checked: vectors.length,
      named_vectors: NAMED_VECTORS.length,
      random_vectors: randomCount,
      random_seed: seed,
      checks: [
        "every variant equals the JavaScript direct DFT on every vector",
        "the JavaScript direct DFT equals the JavaScript radix-2 NTT on every vector",
        "interaction counts are identical on every vector",
        "measured multiplications equal the predicted formula for every variant",
        "@main of the .hvm file collapses to the transform of the ramp",
        "each level of the root tower is the square of the previous one, with one label fewer",
      ],
      all_passed: failures.length === 0,
    },
    variants,
    root_tower: tower,
    examples,
  };
  return { report, failures };
}

// Evaluate the three levels of @roots and check them against each other.
function towerCheck(book, failures) {
  const reducer = new Reducer(book);
  const leaves = (term) => {
    if (term.tag === "NUM") return [term.v];
    return [...leaves(term.a), ...leaves(term.b)];
  };
  let list = reducer.normal({ tag: "REF", name: "roots" });
  const levels = [];
  for (let level = 0; list.name === "Con"; list = list.args[1], level++) {
    const term = list.args[0];
    levels.push({ level, labels: shapeOf(term).split(">"), values: leaves(term) });
  }
  const square = (v) => (v * v) % P;
  levels.forEach((lv, i) => {
    const half = lv.values.length / 2;
    const positive = lv.values.slice(0, half);
    const negative = lv.values.slice(half);
    lv.sign_label = lv.labels[0];
    lv.pairs = positive.map((r, j) => [r, negative[j]]);
    if (!positive.every((r, j) => (r + negative[j]) % P === 0)) failures.push(`root tower level ${i}: the two branches of ${lv.sign_label} are not negatives of each other`);
    lv.squares = positive.map(square);
    if (!sameVector(lv.squares, negative.map(square))) failures.push(`root tower level ${i}: r and -r do not square to the same value`);
    const nextValues = i + 1 < levels.length ? levels[i + 1].values : [1];
    if (!sameVector(lv.squares, nextValues)) failures.push(`root tower level ${i}: squares [${lv.squares}] are not the next level [${nextValues}]`);
    const nextLabels = i + 1 < levels.length ? levels[i + 1].labels : [];
    if (lv.labels.slice(1).join(">") !== nextLabels.join(">")) failures.push(`root tower level ${i}: the next level should carry labels ${lv.labels.slice(1)}`);
  });
  if (levels.length !== log2N) failures.push(`root tower has ${levels.length} levels, expected ${log2N}`);
  if (levels.length && !sameVector(levels[0].values, powersOf(OMEGA))) failures.push("root tower level 0 is not w^0..w^7 in natural order");
  return {
    description: "xs = [x, x^2, x^4]. Level i pairs each value with its negative under one label; squaring removes that label and gives level i + 1.",
    bit_reversed_leaf_order: bitReversedOrder(),
    levels,
  };
}

// ---------------------------------------------------------------------------
// Command line
// ---------------------------------------------------------------------------

export function serializeReport(report) {
  return JSON.stringify(report, null, 2) + "\n";
}

function printTable(report) {
  const rows = report.variants.map((v) => [v.title, v.arithmetic.multiplications, v.arithmetic.additions + v.arithmetic.subtractions, v.arithmetic.reductions_mod_17, v.arithmetic.total, v.interactions.total]);
  const head = ["variant", "mul", "add/sub", "mod", "arith", "interactions"];
  const width = head.map((h, i) => Math.max(h.length, ...rows.map((r) => String(r[i]).length)));
  const line = (cells) => cells.map((c, i) => (i === 0 ? String(c).padEnd(width[i]) : String(c).padStart(width[i]))).join("  ");
  console.log(line(head));
  console.log(width.map((w) => "-".repeat(w)).join("  "));
  rows.forEach((r) => console.log(line(r)));
}

function main() {
  const args = new Set(process.argv.slice(2));
  const { report, failures } = runComparison();
  const text = serializeReport(report);
  if (failures.length) {
    console.error(`FAILED: ${failures.length} check(s)`);
    failures.slice(0, 20).forEach((f) => console.error(`  - ${f}`));
    process.exit(1);
  }
  const target = path.join(HERE, REPORT_FILE);
  if (args.has("--json")) { process.stdout.write(text); return; }
  if (args.has("--check")) {
    const onDisk = fs.existsSync(target) ? fs.readFileSync(target, "utf8") : null;
    if (onDisk !== text) { console.error(`FAILED: ${REPORT_FILE} is stale; run node ic-reduction-compare.mjs`); process.exit(1); }
  } else {
    fs.writeFileSync(target, text);
  }
  console.log(`runtime: ${report.runtime} (hvm4_native_available: ${report.hvm4_native_available})`);
  console.log(`source:  ${report.hvm_source}`);
  console.log(`vectors: ${report.verification.vectors_checked} (${report.verification.named_vectors} named, ${report.verification.random_vectors} random), all variants equal the oracle on every one\n`);
  printTable(report);
  console.log(`\nroot tower: ${report.root_tower.levels.map((l) => `[${l.values}] labels ${l.labels.join(",")}`).join("  ->  ")}`);
  console.log(`\nOK: ${report.verification.checks.length} kinds of check passed. ${args.has("--check") ? `${REPORT_FILE} is up to date.` : `Wrote ${REPORT_FILE}.`}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
