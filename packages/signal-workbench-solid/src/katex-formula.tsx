import type { JSX } from "@solidjs/web";
import katex from "katex";
import "katex/dist/katex.min.css";

export interface KatexFormulaProps {
  /** LaTeX without delimiters. Invalid LaTeX throws. */
  readonly latex: string;
  readonly class?: string;
}

export function KatexFormula(props: KatexFormulaProps): JSX.Element {
  return (
    <div
      class={["wb-formula", props.class]}
      innerHTML={katex.renderToString(props.latex, { throwOnError: true })}
    />
  );
}
