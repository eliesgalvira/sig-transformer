/** The module that `bend ntt8_mod17.bend -o dist/ntt8_mod17.mjs` compiles. */
declare module "*/ntt8_mod17.mjs" {
  export type V8 = { readonly $: "V8" } & Readonly<
    Record<`x${0 | 1 | 2 | 3 | 4 | 5 | 6 | 7}`, number>
  >;

  const bend: {
    readonly dft8: (input: V8) => V8;
    readonly ntt8: (input: V8) => V8;
  };
  export default bend;
}
