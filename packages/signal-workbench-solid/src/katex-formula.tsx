import type { JSX } from "@solidjs/web";
import "katex/dist/katex.min.css";
import { RENDERED_FORMULAS } from "virtual:katex-formulas";
import type { FormulaTemplateKey } from "./formulas.js";

export interface KatexFormulaProps {
  readonly formula: FormulaTemplateKey;
  readonly class?: string;
}

export function renderFormula(formula: FormulaTemplateKey): string {
  return RENDERED_FORMULAS[formula];
}

export function KatexFormula(props: KatexFormulaProps): JSX.Element {
  return (
    <div
      class={["wb-formula", props.class]}
      innerHTML={renderFormula(props.formula)}
    />
  );
}
