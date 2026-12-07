declare module "virtual:katex-formulas" {
  type FormulaTemplateKey = import("./formulas.js").FormulaTemplateKey;
  export const RENDERED_FORMULAS: Readonly<Record<FormulaTemplateKey, string>>;
}
