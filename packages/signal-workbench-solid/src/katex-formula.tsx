import type { JSX } from "@solidjs/web";
import "katex/dist/katex.min.css";
import { RENDERED_FORMULAS } from "virtual:katex-formulas";
import { applyFormulaTemplate, type FormulaSelection } from "./formulas.js";

export interface KatexFormulaProps {
  readonly formula: FormulaSelection;
  readonly class?: string;
}

export function renderFormula(selection: FormulaSelection): string {
  return applyFormulaTemplate(RENDERED_FORMULAS, selection);
}

export function KatexFormula(props: KatexFormulaProps): JSX.Element {
  return (
    <div
      class={["wb-formula", props.class]}
      innerHTML={renderFormula(props.formula)}
    />
  );
}
