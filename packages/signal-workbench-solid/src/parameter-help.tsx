import type { JSX } from "@solidjs/web";
import { onSettled } from "solid-js";
import { createAnchoredSurface } from "./anchored-surface.js";

const HOVER_DELAY_MS = 150;

/**
 * A hint opens without closing a menu or a list. Browsers that lack hints read
 * the value as "manual", which nothing dismisses, so they get "auto" instead.
 */
const HELP_POPOVER = (() => {
  const probe = document.createElement("div");
  probe.popover = "hint";
  return probe.popover === "hint" ? "hint" : "auto";
})();

/** The id of a field's visible label, which names the field. */
export const labelId = (field: string) => `${field}-label`;

/** The id of a field's help text, which describes the field. */
export const helpId = (field: string) => `${field}-help`;

export interface ParameterHelpProps {
  /** The id of the field this labels. */
  readonly field: string;
  readonly label: string;
  readonly help: string;
}

/**
 * A field's label, which also reveals what the field does: on hover, on
 * keyboard focus, and on a press, which is all that touch has.
 */
export function ParameterHelp(props: ParameterHelpProps): JSX.Element {
  const anchored = createAnchoredSurface();
  let trigger!: HTMLButtonElement;
  let surface!: HTMLDivElement;
  let hover: ReturnType<typeof setTimeout> | undefined;

  const cancelHover = () => {
    clearTimeout(hover);
  };
  onSettled(() => cancelHover);

  const handlePointerEnter = (event: PointerEvent) => {
    if (event.pointerType === "touch") return;
    cancelHover();
    hover = setTimeout(() => {
      // An "auto" popover would close the menu or the list that is open.
      const closesAnother =
        HELP_POPOVER === "auto" && document.querySelector(":popover-open");
      if (!closesAnother) anchored.show();
    }, HOVER_DELAY_MS);
  };

  // The pointer may move onto the text, and keyboard focus keeps it open.
  const handlePointerLeave = ({ relatedTarget: next, pointerType }: PointerEvent) => {
    if (pointerType === "touch") return;
    cancelHover();
    const stays =
      next instanceof Node && (trigger.contains(next) || surface.contains(next));
    if (!stays && !trigger.matches(":focus-visible")) anchored.hide();
  };

  return (
    <div class="flex w-fit items-center">
      <button
        ref={[
          anchored.trigger,
          (element: HTMLButtonElement) => {
            trigger = element;
          },
        ]}
        type="button"
        id={labelId(props.field)}
        popovertarget={helpId(props.field)}
        aria-describedby={helpId(props.field)}
        class="wb-focus-ring wb-text-muted cursor-help text-left font-mono text-xs font-bold tracking-widest underline decoration-dotted underline-offset-4"
        onPointerEnter={handlePointerEnter}
        onPointerLeave={handlePointerLeave}
        onPointerDown={cancelHover}
        onFocus={() => {
          if (trigger.matches(":focus-visible")) anchored.show();
        }}
      >
        {props.label}
      </button>
      <div
        ref={[
          anchored.surface,
          (element: HTMLDivElement) => {
            surface = element;
          },
        ]}
        id={helpId(props.field)}
        popover={HELP_POPOVER}
        role="tooltip"
        class="wb-help wb-menu-panel wb-text w-max max-w-56 border px-3 py-1.5 font-mono text-xs leading-relaxed"
        onPointerLeave={handlePointerLeave}
      >
        {props.help}
      </div>
    </div>
  );
}
