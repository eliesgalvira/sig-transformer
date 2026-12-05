import type { JSX } from "@solidjs/web";
import { For } from "solid-js";
import { OUTPUT_TYPES, type OutputType } from "./transform.js";

export const OUTPUT_LABELS: Record<OutputType, string> = {
  real: "Real",
  imaginary: "Imaginary",
  modulus: "Modulus",
};

export interface OutputPickerProps {
  readonly selected: OutputType;
  readonly onSelect: (outputType: OutputType) => void;
}

/** Chooses which part of the transform the second chart shows. */
export function OutputPicker(props: OutputPickerProps): JSX.Element {
  return (
    <fieldset class="wb-panel z-10 my-2 inline-flex h-8 w-fit shrink-0 items-center justify-center border p-0.5 max-[19rem]:h-auto max-[19rem]:flex-wrap">
      <legend class="sr-only">Transform output</legend>
      <For each={OUTPUT_TYPES}>
        {(outputType) => (
          <label class="wb-output relative inline-flex h-7 flex-1 cursor-default items-center justify-center border px-3 py-0.5 font-mono text-xs font-medium tracking-wider whitespace-nowrap uppercase select-none">
            <input
              type="radio"
              name="output"
              value={outputType}
              checked={props.selected === outputType}
              // The browser would restore an old choice that the signal lacks.
              autocomplete="off"
              class="sr-only"
              onChange={() => {
                props.onSelect(outputType);
              }}
            />
            {OUTPUT_LABELS[outputType]}
          </label>
        )}
      </For>
    </fieldset>
  );
}
