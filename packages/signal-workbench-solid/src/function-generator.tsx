import type { JSX } from "@solidjs/web";
import { createEffect, createMemo, flush, Show } from "solid-js";
import {
  getFieldPolicies,
  WAVEFORM_TEXT,
  type FieldPolicy,
} from "./field-policy.js";
import { HardwarePanel } from "./hardware-panel.jsx";
import { Icon } from "./icons.jsx";
import { helpId, labelId, ParameterHelp } from "./parameter-help.jsx";
import type { NumericField } from "./signal.js";
import type { SignalWorkbench } from "./signal-workbench.js";
import { WaveformSelect } from "./waveform-select.jsx";

const ERROR_ID = "draft-error";

interface NumberFieldProps {
  readonly field: NumericField;
  readonly policy: FieldPolicy;
  readonly value: string;
  readonly invalid: boolean;
  readonly onEdit: (value: string) => void;
}

function NumberField(props: NumberFieldProps): JSX.Element {
  let input!: HTMLInputElement;

  // A number field reports "1e" as "" and "0." as "0". Writing that back would
  // erase what is being typed, so only a value the field lacks is written.
  const show = (value: string) => {
    if (input.value !== value) input.value = value;
  };
  createEffect(() => props.value, show);

  return (
    <div class="flex flex-col gap-2">
      <ParameterHelp
        field={props.field}
        label={props.policy.label}
        help={props.policy.help}
      />
      <input
        ref={(element) => {
          input = element;
        }}
        type="number"
        id={props.field}
        name={props.field}
        required
        min={props.policy.min}
        max={props.policy.max}
        step={props.policy.step}
        aria-labelledby={labelId(props.field)}
        aria-describedby={
          props.invalid
            ? `${ERROR_ID} ${helpId(props.field)}`
            : helpId(props.field)
        }
        aria-invalid={props.invalid ? "true" : "false"}
        class="wb-control h-8 w-full min-w-0 border px-2.5 py-1 font-mono text-xs tracking-[0.12em]"
        onInput={() => {
          props.onEdit(input.value);
          // The edit may have been clamped back to the value it replaced.
          flush();
          show(props.value);
        }}
      />
    </div>
  );
}

export interface FunctionGeneratorProps {
  readonly workbench: SignalWorkbench;
}

/** Edits the Signal Draft and generates the Committed Signal from it. */
export function FunctionGenerator(props: FunctionGeneratorProps): JSX.Element {
  const policies = createMemo(() => getFieldPolicies(props.workbench.draft()));

  const field = (name: NumericField) => (
    <NumberField
      field={name}
      policy={policies()[name]}
      value={props.workbench.draft()[name]}
      invalid={props.workbench.draftError()?.field === name}
      onEdit={(value) => {
        props.workbench.editDraft({ [name]: value });
      }}
    />
  );

  return (
    <section
      aria-labelledby="generator-title"
      class="wb-generator wb-panel flex h-full flex-col gap-4 pt-4"
    >
      <div class="grid gap-1 px-6 pt-6 pb-4 font-mono text-xs">
        <h2
          id="generator-title"
          class="wb-title font-bold tracking-widest uppercase"
        >
          Function Generator
        </h2>
        <p class="wb-text-soft font-bold tracking-widest uppercase">
          Parametrized functions
        </p>
        <div class="wb-notice mt-4">
          <Icon name="pointer" class="size-4" />
          <h3 class="font-bold tracking-widest uppercase">Canvas Controls</h3>
          <p class="wb-text-muted col-start-2 mt-1.5 leading-relaxed text-balance md:text-pretty">
            To zoom in or zoom out on the graphs use your mouse wheel,
            two-finger scroll on touchpad or pinch with your fingers on mobile.
          </p>
        </div>
        <Show when={props.workbench.draftError()}>
          {(error) => (
            <div role="alert" class="wb-notice is-error mt-4">
              <Icon name="warning" class="size-4" />
              <p class="wb-notice-title font-bold tracking-widest uppercase">
                Workbench State
              </p>
              <p
                id={ERROR_ID}
                class="col-start-2 mt-1.5 leading-relaxed text-balance md:text-pretty"
              >
                {error().message}
              </p>
            </div>
          )}
        </Show>
      </div>
      <form
        // The stored draft fills the fields, not the browser's memory of them.
        autocomplete="off"
        aria-labelledby="generator-title"
        class="flex flex-1 flex-col justify-between"
        onSubmit={(event) => {
          event.preventDefault();
          const form = event.currentTarget;
          props.workbench.generate();
          flush();
          const error = props.workbench.draftError();
          const control = error && form.elements.namedItem(error.field);
          if (control instanceof HTMLElement) control.focus();
        }}
      >
        <div class="flex flex-1 flex-col px-6">
          <div class="grid grid-cols-2 gap-x-3 gap-y-4">
            {field("start")}
            {field("end")}
            <div class="flex flex-col gap-2">
              <ParameterHelp
                field="waveform"
                label={WAVEFORM_TEXT.label}
                help={WAVEFORM_TEXT.help}
              />
              <WaveformSelect
                value={props.workbench.draft().waveform}
                onChange={(waveform) => {
                  props.workbench.editDraft({ waveform });
                }}
              />
            </div>
            {field("amplitude")}
            {field("frequency")}
            {field("phase")}
            {field("interval")}
            {field("bandwidth")}
          </div>
          <HardwarePanel />
        </div>
        <div class="flex p-4 pt-2">
          <button
            type="submit"
            class="wb-submit h-9 w-full border bg-clip-padding font-mono text-xs font-bold tracking-widest uppercase select-none active:translate-y-px"
          >
            Generate function
          </button>
        </div>
      </form>
    </section>
  );
}
