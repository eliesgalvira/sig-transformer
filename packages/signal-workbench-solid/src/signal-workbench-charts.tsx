import {
  NumericAreaChart,
  type NumericPoint,
} from "@sig-transformer/solid-lightweight-charts";
import type { JSX } from "@solidjs/web";
import {
  createMemo,
  onSettled,
  refresh,
  Show,
  type Accessor,
} from "solid-js";
import {
  formatCoordinate,
  formatValue,
  getAreaOptions,
  getChartOptions,
} from "./chart-presentation.js";
import {
  selectInputFormula,
  selectOutputFormula,
  type FormulaTemplateKey,
} from "./formulas.js";
import { KatexFormula } from "./katex-formula.jsx";
import { OUTPUT_LABELS, OutputPicker } from "./output-picker.jsx";
import type { SignalWorkbench } from "./signal-workbench.js";

const chartClass = "relative min-h-0 w-full flex-1";

/** Reads the media query itself, so no signal mirrors what it already knows. */
function createSmallScreenQuery(): Accessor<boolean> {
  const query = window.matchMedia("(width < 640px)");
  const matches = createMemo(() => query.matches);

  onSettled(() => {
    const update = () => {
      void refresh(matches);
    };
    query.addEventListener("change", update);
    return () => {
      query.removeEventListener("change", update);
    };
  });

  return matches;
}

/** The plots are canvases, so this says in words what they show. */
function describePoints(points: readonly NumericPoint[], unit: string): string {
  const first = points[0];
  const last = points.at(-1);
  if (first === undefined || last === undefined) return "No points.";

  const values = points.map(({ y }) => y);
  const lowest = values.reduce((a, b) => Math.min(a, b));
  const highest = values.reduce((a, b) => Math.max(a, b));
  return `${points.length} points from ${formatCoordinate(first.x)} to ${formatCoordinate(last.x)} ${unit}, with values between ${formatValue(lowest)} and ${formatValue(highest)}.`;
}

function ChartLegend(props: {
  readonly formula: FormulaTemplateKey;
  readonly point: NumericPoint | undefined;
}): JSX.Element {
  return (
    <Show when={props.point}>
      {(point) => (
        <div class="wb-text pointer-events-none absolute top-0 left-0 z-10 max-w-[80vw] rounded p-2 font-mono font-light break-words md:max-w-xl">
          <KatexFormula formula={props.formula} class="text-base md:text-lg" />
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
  const isSmallScreen = createSmallScreenQuery();
  const chartOptions = createMemo(() =>
    getChartOptions(props.workbench.theme(), isSmallScreen()),
  );

  return (
    <div class="relative flex h-full w-full flex-col gap-4 overflow-hidden p-4 pt-10">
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
            formula={selectInputFormula(props.workbench.committedSignal())}
            point={activePoint()}
          />
        )}
      </NumericAreaChart>

      <OutputPicker
        selected={props.workbench.outputType()}
        onSelect={props.workbench.selectOutput}
      />

      <NumericAreaChart
        role="group"
        aria-label={`Transform output, ${OUTPUT_LABELS[props.workbench.outputType()].toLowerCase()}`}
        class={chartClass}
        data={props.workbench.output()}
        chartOptions={chartOptions()}
        areaOptions={getAreaOptions(props.workbench.theme(), "output")}
      >
        {(activePoint) => (
          <ChartLegend
            formula={selectOutputFormula(
              props.workbench.committedSignal(),
              props.workbench.outputType(),
            )}
            point={activePoint()}
          />
        )}
      </NumericAreaChart>

      <p role="status" class="sr-only">
        Input: {describePoints(props.workbench.input(), "seconds")}{" "}
        {OUTPUT_LABELS[props.workbench.outputType()]} output:{" "}
        {describePoints(props.workbench.output(), "hertz")}
      </p>
    </div>
  );
}
