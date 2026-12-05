import type { JSX } from "@solidjs/web";
import { createAnchoredSurface } from "./anchored-surface.js";
import { Icon } from "./icons.jsx";
import type { WorkbenchTheme } from "./workbench-storage.js";

const MENU_ID = "workbench-menu";

export interface WorkbenchMenuProps {
  readonly theme: WorkbenchTheme;
  readonly onThemeChange: (theme: WorkbenchTheme) => void;
}

/** The theme switch and the repository link, behind the header button. */
export function WorkbenchMenu(props: WorkbenchMenuProps): JSX.Element {
  const anchored = createAnchoredSurface();
  const isCream = () => props.theme === "cream";

  return (
    <div>
      <button
        ref={anchored.trigger}
        type="button"
        aria-label="Workbench menu"
        popovertarget={MENU_ID}
        class="wb-menu-button wb-focus-ring wb-menu-action wb-panel-soft wb-title flex size-9 items-center justify-center rounded-[0.35rem] border backdrop-blur-md"
      >
        <span class="wb-burger">
          <span />
          <span />
          <span />
        </span>
      </button>
      <div
        ref={anchored.surface}
        id={MENU_ID}
        popover="auto"
        role="dialog"
        aria-labelledby={`${MENU_ID}-title`}
        class="wb-menu wb-menu-panel wb-menu-grid w-[16.5rem] overflow-hidden rounded-[0.55rem] border p-3.5 font-mono text-sm backdrop-blur-xl"
      >
        <div class="absolute inset-x-0 top-0 h-px bg-linear-to-r from-transparent via-(--wb-accent) to-transparent opacity-70" />
        <div class="flex items-start justify-between gap-3">
          <div>
            <p class="wb-accent text-[11px] font-bold tracking-[0.35em] uppercase">
              Access Panel
            </p>
            <h2
              id={`${MENU_ID}-title`}
              class="wb-title mt-2 text-[1.45rem] font-bold tracking-[0.14em] uppercase"
            >
              Surface Controls
            </h2>
          </div>
          <div
            aria-hidden="true"
            class="wb-panel-soft wb-text-muted rounded-[0.35rem] border px-2 py-1 text-[10px] tracking-[0.22em] uppercase"
          >
            {props.theme}
          </div>
        </div>

        <div class="wb-panel mt-4 flex items-center justify-between gap-3 rounded-[0.45rem] border p-3">
          <div>
            <p class="wb-text-soft text-[10px] font-bold tracking-[0.28em] uppercase">
              Theme
            </p>
            <p class="wb-title mt-1 text-xs tracking-[0.14em] uppercase">
              {isCream() ? "Cream Mode" : "Dark Mode"}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-label="Cream theme"
            aria-checked={isCream() ? "true" : "false"}
            autofocus
            class="wb-theme-switch wb-focus-ring wb-menu-action relative flex h-8 w-[4.5rem] items-center justify-between rounded-[0.45rem] border px-2.5 text-[9px] font-bold tracking-[0.1em] uppercase"
            onClick={() => {
              props.onThemeChange(isCream() ? "dark" : "cream");
            }}
          >
            <span class="wb-theme-thumb absolute left-1 flex size-6 items-center justify-center rounded-[0.3rem] border shadow-[0_6px_14px_rgba(0,0,0,0.12)]">
              <Icon name={isCream() ? "sun" : "moon"} class="size-3" />
            </span>
            <span aria-hidden="true">D</span>
            <span aria-hidden="true">C</span>
          </button>
        </div>

        <a
          href="https://www.github.com/eliesgalvira/sig-transformer"
          target="_blank"
          rel="noopener noreferrer"
          class="wb-menu-link wb-focus-ring wb-menu-action wb-panel mt-3 flex items-center justify-between rounded-[0.45rem] border p-3"
        >
          <span>
            <span class="wb-text-soft block text-[10px] font-bold tracking-[0.28em] uppercase">
              Repository
            </span>
            <span class="wb-title mt-1 block text-xs tracking-[0.16em] uppercase">
              Open on GitHub
            </span>
          </span>
          <span class="wb-menu-link-icon wb-panel-soft wb-accent flex size-7 items-center justify-center rounded-[0.35rem] border">
            <Icon name="github" class="size-3" />
          </span>
        </a>
      </div>
    </div>
  );
}
