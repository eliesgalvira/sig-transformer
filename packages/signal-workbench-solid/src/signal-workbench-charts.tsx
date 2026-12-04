import {
  NumericAreaChart,
  type NumericPoint,
} from "@sig-transformer/solid-lightweight-charts";
import type { JSX } from "@solidjs/web";
import {
  createMemo,
  createSignal,
  createUniqueId,
  onSettled,
  Show,
  type Accessor,
} from "solid-js";
import {
  formatCoordinate,
  formatValue,
  getAreaOptions,
  getChartOptions,
} from "./chart-presentation.js";
import { getInputFormula, getOutputFormula } from "./formulas.js";
import { KatexFormula } from "./katex-formula.jsx";
import { OutputTabs, outputTabId } from "./output-tabs.jsx";
import type { SignalWorkbench } from "./signal-workbench.js";

const chartClass = "relative min-h-0 w-full flex-1";

function createSmallScreenQuery(): Accessor<boolean> {
  const query = window.matchMedia("(width < 640px)");
  const [matches, setMatches] = createSignal(query.matches);

  onSettled(() => {
    const update = () => {
      setMatches(query.matches);
    };
    query.addEventListener("change", update);
    return () => {
      query.removeEventListener("change", update);
    };
  });

  return matches;
}

function ChartLegend(props: {
  readonly latex: string;
  readonly point: NumericPoint | undefined;
}): JSX.Element {
  return (
    <Show when={props.point}>
      {(point) => (
        <div class="wb-text pointer-events-none absolute top-0 left-0 z-10 max-w-[80vw] rounded p-2 font-mono font-light break-words md:max-w-xl">
          <KatexFormula latex={props.latex} class="text-base md:text-lg" />
          <div class="text-sm md:text-base" data-legend="value">
            {formatValue(point().y)}
          </div>
          <div class="text-xs md:text-sm" data-legend="coordinate">
            {formatCoordinate(point().x)}
          </div>
        </div>
      )}
    </Show>
  );
}

export interface SignalWorkbenchChartsProps {
  readonly workbench: SignalWorkbench;
}

/** The Committed Signal above the selected output of its transform. */
export function SignalWorkbenchCharts(
  props: SignalWorkbenchChartsProps,
): JSX.Element {
  const id = createUniqueId();
  const tabsId = `${id}-output`;
  const panelId = `${id}-panel`;
  const isSmallScreen = createSmallScreenQuery();
  const chartOptions = createMemo(() =>
    getChartOptions(props.workbench.theme(), isSmallScreen()),
  );

  return (
    <div
      data-workbench-theme={props.workbench.theme()}
      class="relative flex h-full w-full flex-col gap-4 overflow-hidden p-4 pt-10"
    >
      <NumericAreaChart
        role="group"
        aria-label="Sampled input signal"
        class={chartClass}
        data={props.workbench.input()}
        chartOptions={chartOptions()}
        areaOptions={getAreaOptions(props.workbench.theme(), "input")}
      >
        {(activePoint) => (
          <ChartLegend
            latex={getInputFormula(props.workbench.committedSignal())}
            point={activePoint()}
          />
        )}
      </NumericAreaChart>

      <OutputTabs
        id={tabsId}
        panelId={panelId}
        selected={props.workbench.outputType()}
        onSelect={props.workbench.selectOutput}
      />

      <NumericAreaChart
        role="tabpanel"
        id={panelId}
        aria-labelledby={outputTabId(tabsId, props.workbench.outputType())}
        class={chartClass}
        data={props.workbench.output()}
        chartOptions={chartOptions()}
        areaOptions={getAreaOptions(props.workbench.theme(), "output")}
      >
        {(activePoint) => (
          <ChartLegend
            latex={getOutputFormula(
              props.workbench.committedSignal(),
              props.workbench.outputType(),
            )}
            point={activePoint()}
          />
        )}
      </NumericAreaChart>
    </div>
  );
}
