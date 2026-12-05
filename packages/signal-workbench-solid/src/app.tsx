import type { JSX } from "@solidjs/web";
import { createEffect, Errored } from "solid-js";
import { bindTheme } from "./bind-theme.js";
import { FunctionGenerator } from "./function-generator.jsx";
import { SignalWorkbenchCharts } from "./signal-workbench-charts.jsx";
import { createSignalWorkbench } from "./signal-workbench.js";
import { readWorkbench, saveWorkbench } from "./workbench-storage.js";
import { WorkbenchShell } from "./workbench-shell.jsx";

function InfoCard(props: {
  readonly href: string;
  readonly title: string;
  readonly body: string;
}): JSX.Element {
  return (
    <li>
      <a
        href={props.href}
        target="_blank"
        rel="noopener noreferrer"
        class="wb-card wb-focus-ring wb-panel block h-full border px-5 py-5 font-mono backdrop-blur-sm"
      >
        <h3 class="wb-card-title text-sm font-bold tracking-widest uppercase">
          [{props.title}]
          <span aria-hidden="true" class="wb-card-arrow ml-2 inline-block">
            &gt;&gt;
          </span>
        </h3>
        <p class="wb-card-body wb-text-muted mt-3 border-l-2 pl-3 text-xs leading-relaxed">
          {props.body}
        </p>
      </a>
    </li>
  );
}

export function App(): JSX.Element {
  const workbench = createSignalWorkbench(readWorkbench());
  const changeTheme = bindTheme(workbench.theme, workbench.setTheme);
  // Apart, so that editing here does not store this tab's signal over another's.
  createEffect(
    workbench.draft,
    (draft) => {
      saveWorkbench({ draft });
    },
    { defer: true },
  );
  createEffect(
    workbench.committedSignal,
    (committed) => {
      saveWorkbench({ committed });
    },
    { defer: true },
  );

  return (
    <WorkbenchShell
      page="/"
      title="Signal Workbench"
      subtitle="// signal transformer tool by Elies"
      theme={workbench.theme()}
      onThemeChange={changeTheme}
      footer={
        <p>
          Charts made with{" "}
          <a
            href="https://www.tradingview.com/lightweight-charts/"
            target="_blank"
            rel="noopener noreferrer"
            class="wb-link wb-focus-ring"
          >
            lightweight-charts
          </a>
        </p>
      }
    >
      <div class="grid grid-cols-1 items-stretch gap-6 md:grid-cols-12">
        <div class="wb-panel relative overflow-hidden min-h-[620px] border p-1 shadow-[0_0_20px_rgba(0,0,0,0.18)] backdrop-blur-md md:col-span-4 md:min-h-[720px]">
          <div class="wb-corner top-0 left-0 border-t-2 border-l-2" />
          <div class="wb-corner top-0 right-0 border-t-2 border-r-2" />
          <div class="wb-corner bottom-0 left-0 border-b-2 border-l-2" />
          <div class="wb-corner right-0 bottom-0 border-r-2 border-b-2" />
          <FunctionGenerator workbench={workbench} />
        </div>
        <section
          aria-labelledby="oscilloscope-title"
          class="relative min-h-[500px] md:col-span-8 md:min-h-0"
        >
          <div class="wb-chart-shell flex size-full flex-col border p-1 backdrop-blur-md md:absolute md:inset-0">
            <h2
              id="oscilloscope-title"
              class="wb-accent absolute top-0 left-4 z-20 rounded-b-[8px] border-x border-b border-(--wb-border) bg-(--wb-accent-soft) px-2 py-1 font-mono text-xs font-bold tracking-widest"
            >
              OSCILLOSCOPE VIEW
            </h2>
            <div class="relative z-10 flex min-h-0 w-full flex-1 flex-col overflow-hidden">
              <div class="wb-scanlines pointer-events-none absolute inset-0 z-20 opacity-25" />
              <Errored
                fallback={(error) => (
                  <p role="alert" class="p-4 pt-10 font-mono text-xs">
                    The charts cannot show this signal. {String(error())}
                  </p>
                )}
              >
                <SignalWorkbenchCharts workbench={workbench} />
              </Errored>
            </div>
          </div>
        </section>
      </div>

      <section aria-labelledby="documentation-title" class="mt-12 mb-8">
        <div class="mb-6 flex items-center gap-4">
          <div class="h-px flex-1 bg-(--wb-border)" />
          <h2
            id="documentation-title"
            class="wb-accent font-mono text-sm font-bold tracking-widest"
          >
            DOCUMENTATION MODULES
          </h2>
          <div class="h-px flex-1 bg-(--wb-border)" />
        </div>
        <ul
          role="list"
          class="mx-auto grid w-full max-w-4xl grid-cols-1 gap-6 sm:grid-cols-2"
        >
          <InfoCard
            href="https://en.wikipedia.org/wiki/Discrete_Fourier_transform"
            title="DFT Analysis"
            body="Mathematical framework for discrete signals."
          />
          <InfoCard
            href="https://www.youtube.com/watch?v=h7apO7q16V0"
            title="FFT Implementation"
            body="Algorithm visual reference and data processing details."
          />
        </ul>
      </section>
    </WorkbenchShell>
  );
}
