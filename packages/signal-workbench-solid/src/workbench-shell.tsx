import type { JSX } from "@solidjs/web";
import { For } from "solid-js";
import { WorkbenchMenu, type WorkbenchMenuProps } from "./workbench-menu.jsx";

const pages = [
  { href: "/", label: "Workbench" },
  { href: "/ntt/", label: "Exact NTT" },
] as const;

/** The faint signals behind every page. */
function Backdrop(): JSX.Element {
  return (
    <div
      aria-hidden="true"
      class="wb-backdrop pointer-events-none absolute inset-0 opacity-20"
    >
      <svg
        preserveAspectRatio="none"
        viewBox="0 0 1440 1000"
        fill="none"
        stroke="currentColor"
        class="size-full text-(--wb-wave)"
      >
        <path
          stroke-width="1.5"
          opacity="0.4"
          d="M0 160 Q 40 80, 80 160 T 160 160 T 240 160 T 320 160 T 400 160 T 480 160 T 560 160 T 640 160 T 720 160 T 800 160 T 880 160 T 960 160 T 1040 160 T 1120 160 T 1200 160 T 1280 160 T 1360 160 T 1440 160"
        />
        <path
          stroke-width="1"
          opacity="0.3"
          d="M0 160 Q 60 250, 120 160 T 240 160 T 360 160 T 480 160 T 600 160 T 720 160 T 840 160 T 960 160 T 1080 160 T 1200 160 T 1320 160 T 1440 160"
        />
        <path
          stroke-width="2"
          opacity="0.4"
          d="M0 400C120 400 240 200 360 200s240 400 360 400 240-400 360-400 240 200 360 200"
        />
        <path
          stroke-width="1"
          opacity="0.3"
          d="M0 400C120 400 240 300 360 300s240 200 360 200 240-200 360-200 240 100 360 100"
        />
        <path
          stroke-width="3"
          opacity="0.15"
          d="M0 600c150 0 200-300 350-300s200 300 350 300 200-300 350-300 200 300 350 300"
        />
        <path
          stroke-width="2"
          opacity="0.4"
          d="M0 880 C 200 800, 400 960, 720 880 S 1240 960, 1440 880"
        />
        <path
          stroke-width="1"
          opacity="0.2"
          d="M0 900 C 300 980, 500 820, 720 900 S 1140 820, 1440 900"
        />
      </svg>
    </div>
  );
}

export interface WorkbenchShellProps extends WorkbenchMenuProps {
  /** Which of the site's pages this is. */
  readonly page: (typeof pages)[number]["href"];
  readonly title: string;
  readonly subtitle: string;
  readonly children: JSX.Element;
  readonly footer: JSX.Element;
}

/** The backdrop, header and footer that both pages share. */
export function WorkbenchShell(props: WorkbenchShellProps): JSX.Element {
  return (
    <div class="bg-workbench relative min-h-screen overflow-hidden">
      <Backdrop />
      <header class="wb-header relative z-10 w-full border-b px-4 py-5 font-mono backdrop-blur-md">
        <div class="absolute top-0 left-0 h-1 w-full bg-linear-to-r from-purple-500/0 via-purple-400/50 to-purple-500/0" />
        <div class="mx-auto flex w-full max-w-[90rem] items-center justify-between">
          <nav aria-label="Pages">
            <ul role="list" class="flex gap-4 sm:gap-6">
              <For each={pages}>
                {(page) => (
                  <li>
                    <a
                      href={page.href}
                      aria-current={props.page === page.href ? "page" : undefined}
                      class="wb-nav-link wb-focus-ring block py-2 text-xs font-bold tracking-widest uppercase"
                    >
                      {page.label}
                    </a>
                  </li>
                )}
              </For>
            </ul>
          </nav>
          <WorkbenchMenu
            theme={props.theme}
            onThemeChange={props.onThemeChange}
          />
        </div>
        <div class="mx-auto mt-3 flex w-full max-w-[90rem] flex-col items-center px-12 text-center uppercase sm:px-20">
          <h1 class="wb-title relative mb-2 text-4xl leading-none font-bold tracking-tighter md:text-5xl">
            <span class="wb-title-glow absolute -inset-1 rounded-full bg-(--wb-accent-soft) blur-xl" />
            <span class="relative">{props.title}</span>
          </h1>
          <p class="wb-subtitle text-sm tracking-widest md:text-base">
            {props.subtitle}
          </p>
        </div>
      </header>

      <div class="wb-text relative z-10 mx-auto flex w-full max-w-[90rem] flex-col px-4 pt-8 pb-12 leading-relaxed">
        <main>{props.children}</main>
        <footer class="wb-text-muted mt-12 mb-4 flex w-full items-center justify-center border-t border-(--wb-border) px-4 pt-8 text-center font-mono text-xs">
          {props.footer}
        </footer>
      </div>
    </div>
  );
}
