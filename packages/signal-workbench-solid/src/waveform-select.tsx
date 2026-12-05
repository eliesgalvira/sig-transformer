import type { JSX } from "@solidjs/web";
import { For, onSettled } from "solid-js";
import { createAnchoredSurface } from "./anchored-surface.js";
import { Icon } from "./icons.jsx";
import { helpId, labelId } from "./parameter-help.jsx";
import { WAVEFORMS, type Waveform } from "./signal.js";

const labels: Record<Waveform, string> = {
  square: "Square",
  triangle: "Triangle",
  sinc: "Sinc",
  cos: "Cosine",
  sin: "Sine",
  exp: "exp",
  sign: "sign",
};

const FIELD = "waveform";
const WINDOW_MARGIN = 10;
const LISTBOX_ID = `${FIELD}-options`;
const TYPEAHEAD_RESET_MS = 500;

const optionId = (waveform: Waveform) => `${FIELD}-${waveform}`;

/** Finds the next option that starts with the typed text, wrapping around. */
function findByTypeahead(typed: string, from: number): number {
  // Repeating one letter steps through the options that start with it.
  const text = /^(.)\1+$/.test(typed) ? typed.slice(0, 1) : typed;
  const first = text.length === 1 ? from + 1 : from;

  for (let step = 0; step < WAVEFORMS.length; step++) {
    const index = (first + step) % WAVEFORMS.length;
    const waveform = WAVEFORMS[index];
    if (waveform && labels[waveform].toLowerCase().startsWith(text)) {
      return index;
    }
  }
  return from;
}

/** How far the list has to move for both of its ends to be in the window. */
function getListShift(trigger: HTMLElement, selected: number): number {
  // An option is as tall as the trigger, and the list has a 1px border.
  const { top, height } = trigger.getBoundingClientRect();
  const listTop = top - selected * height - 1;
  const lowest = window.innerHeight - WAVEFORMS.length * height - 2 - WINDOW_MARGIN;
  return Math.max(WINDOW_MARGIN, Math.min(listTop, lowest)) - listTop;
}

export interface WaveformSelectProps {
  readonly value: Waveform;
  readonly onChange: (waveform: Waveform) => void;
}

/**
 * The WAI-ARIA select-only combobox. Focus stays on the trigger; the active
 * option is the one `aria-activedescendant` names, and nothing changes until
 * it is chosen.
 */
export function WaveformSelect(props: WaveformSelectProps): JSX.Element {
  const anchored = createAnchoredSurface();
  let trigger!: HTMLButtonElement;
  let typed = "";
  let typeahead: ReturnType<typeof setTimeout> | undefined;
  onSettled(() => () => {
    clearTimeout(typeahead);
  });

  const activeIndex = () =>
    WAVEFORMS.findIndex(
      (waveform) =>
        optionId(waveform) === trigger.getAttribute("aria-activedescendant"),
    );

  const activate = (index: number) => {
    const next = WAVEFORMS[Math.max(0, Math.min(index, WAVEFORMS.length - 1))];
    if (next === undefined) return;
    trigger.setAttribute("aria-activedescendant", optionId(next));
    for (const waveform of WAVEFORMS) {
      const option = document.getElementById(optionId(waveform));
      option?.toggleAttribute("data-active", waveform === next);
      if (waveform === next) option?.scrollIntoView({ block: "nearest" });
    }
  };

  const choose = (waveform: Waveform | undefined) => {
    if (waveform !== undefined) props.onChange(waveform);
    anchored.hide();
  };

  const search = (letter: string) => {
    clearTimeout(typeahead);
    typeahead = setTimeout(() => {
      typed = "";
    }, TYPEAHEAD_RESET_MS);
    typed += letter.toLowerCase();
    activate(findByTypeahead(typed, activeIndex()));
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey) return;
    const { key } = event;
    const wasOpen = anchored.isOpen();
    const presses = key === "Enter" || key === " ";

    if (
      wasOpen &&
      (presses || key === "Tab" || (key === "ArrowUp" && event.altKey))
    ) {
      // Tab also moves on to the next field.
      if (key !== "Tab") event.preventDefault();
      choose(WAVEFORMS[activeIndex()]);
      return;
    }
    // While closed, Enter and Space press the button, which opens the list.
    if (presses) return;

    const moves: Partial<Record<string, () => void>> = {
      ArrowDown: () => {
        if (wasOpen) activate(activeIndex() + 1);
      },
      ArrowUp: () => {
        if (wasOpen) activate(activeIndex() - 1);
      },
      // Ten options at a time, which is past either end of these seven.
      PageDown: () => {
        if (wasOpen) activate(activeIndex() + 10);
      },
      PageUp: () => {
        if (wasOpen) activate(activeIndex() - 10);
      },
      Home: () => {
        activate(0);
      },
      End: () => {
        activate(WAVEFORMS.length - 1);
      },
    };
    if (!wasOpen && key.startsWith("Page")) return;
    const move = moves[key];
    if (move === undefined && (key.length !== 1 || event.altKey)) return;

    event.preventDefault();
    anchored.show();
    if (move) move();
    else search(key);
  };

  return (
    <>
      <button
        ref={[
          anchored.trigger,
          (element: HTMLButtonElement) => {
            trigger = element;
          },
        ]}
        type="button"
        role="combobox"
        id={FIELD}
        popovertarget={LISTBOX_ID}
        aria-controls={LISTBOX_ID}
        aria-expanded="false"
        aria-haspopup="listbox"
        aria-labelledby={labelId(FIELD)}
        aria-describedby={helpId(FIELD)}
        class="wb-control flex h-8 w-full items-center justify-between gap-1.5 border pr-2 pl-2.5 font-mono text-xs font-medium tracking-[0.12em] whitespace-nowrap uppercase select-none"
        onKeyDown={handleKeyDown}
      >
        {labels[props.value]}
        <Icon name="chevronDown" class="wb-chevron size-4 shrink-0" />
      </button>
      <div
        ref={anchored.surface}
        id={LISTBOX_ID}
        popover="auto"
        role="listbox"
        aria-labelledby={labelId(FIELD)}
        class="wb-listbox wb-menu-panel wb-text border"
        style={{ "--selected": WAVEFORMS.indexOf(props.value) }}
        // Keeps focus on the trigger while the list is pressed.
        onPointerDown={(event) => {
          event.preventDefault();
        }}
        onMouseDown={(event) => {
          event.preventDefault();
        }}
        onBeforeToggle={(event) => {
          const opens = event.newState === "open";
          trigger.setAttribute("aria-expanded", String(opens));
          if (opens) {
            const selected = WAVEFORMS.indexOf(props.value);
            event.currentTarget.style.setProperty(
              "--shift",
              `${getListShift(trigger, selected)}px`,
            );
            activate(selected);
            // The shift was measured for this window.
            window.addEventListener("resize", anchored.hide, { once: true });
          } else {
            window.removeEventListener("resize", anchored.hide);
            trigger.removeAttribute("aria-activedescendant");
          }
        }}
      >
        <For each={WAVEFORMS}>
          {(waveform, index) => (
            <div
              role="option"
              id={optionId(waveform)}
              aria-selected={props.value === waveform ? "true" : "false"}
              class="wb-option relative flex h-8 items-center pr-8 pl-2 font-mono text-xs font-medium tracking-[0.12em] uppercase select-none"
              onPointerMove={() => {
                activate(index());
              }}
              onClick={() => {
                choose(waveform);
              }}
            >
              {labels[waveform]}
              <Icon name="check" class="wb-check absolute right-2 size-4" />
            </div>
          )}
        </For>
      </div>
    </>
  );
}
