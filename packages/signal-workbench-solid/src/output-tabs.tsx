import type { JSX } from "@solidjs/web";
import { For } from "solid-js";
import { OUTPUT_TYPES, type OutputType } from "./transform.js";

const labels: Record<OutputType, string> = {
  real: "Real",
  imaginary: "Imaginary",
  modulus: "Modulus",
};

const steps: Partial<Record<string, (index: number) => number>> = {
  ArrowLeft: (index) => index - 1,
  ArrowRight: (index) => index + 1,
  Home: () => 0,
  End: () => OUTPUT_TYPES.length - 1,
};

export interface OutputTabsProps {
  readonly id: string;
  readonly panelId: string;
  readonly selected: OutputType;
  readonly onSelect: (outputType: OutputType) => void;
}

export function outputTabId(tabsId: string, outputType: OutputType): string {
  return `${tabsId}-${outputType}`;
}

/** Chooses the transform output. Arrow keys, Home and End select and focus. */
export function OutputTabs(props: OutputTabsProps): JSX.Element {
  const tabs = new Map<OutputType, HTMLButtonElement>();

  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.altKey || event.metaKey || event.ctrlKey) return;
    const step = steps[event.key];
    if (step === undefined) return;

    event.preventDefault();
    const next = OUTPUT_TYPES.at(
      step(OUTPUT_TYPES.indexOf(props.selected)) % OUTPUT_TYPES.length,
    );
    if (next === undefined) return;
    props.onSelect(next);
    tabs.get(next)?.focus();
  };

  return (
    <div
      role="tablist"
      aria-label="Transform output"
      class="wb-panel z-10 my-2 inline-flex h-8 w-fit shrink-0 items-center justify-center border p-0.5"
      onKeyDown={handleKeyDown}
    >
      <For each={OUTPUT_TYPES}>
        {(outputType) => (
          <button
            ref={(element) => {
              tabs.set(outputType, element);
            }}
            type="button"
            role="tab"
            id={outputTabId(props.id, outputType)}
            aria-controls={props.panelId}
            aria-selected={props.selected === outputType ? "true" : "false"}
            tabindex={props.selected === outputType ? 0 : -1}
            class="wb-tab relative inline-flex h-7 flex-1 items-center justify-center border px-3 py-0.5 font-mono text-xs font-medium tracking-wider whitespace-nowrap uppercase transition-colors"
            onClick={() => {
              props.onSelect(outputType);
            }}
          >
            {labels[outputType]}
          </button>
        )}
      </For>
    </div>
  );
}
