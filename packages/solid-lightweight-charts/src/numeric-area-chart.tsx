import {
  AreaSeries,
  createOptionsChart,
  type AreaSeriesOptions,
  type DeepPartial,
  type IChartApiBase,
  type ISeriesApi,
  type MouseEventHandler,
  type PriceChartLocalizationOptions,
  type PriceChartOptions,
} from "lightweight-charts";
import {
  createEffect,
  createMemo,
  createSignal,
  omit,
  untrack,
} from "solid-js";
import type { Accessor } from "solid-js";
import type { JSX } from "@solidjs/web";
import { assertPlottable, type NumericPoint } from "./numeric-data.js";

/**
 * Chart options for a numeric horizontal axis. The component owns sizing, so
 * the engine's size options are absent. Tick labels follow
 * `localization.precision`; the crosshair label follows
 * `localization.timeFormatter`, which receives the numeric `x`.
 */
export interface NumericChartOptions extends Omit<
  DeepPartial<PriceChartOptions>,
  "addDefaultPane" | "autoSize" | "height" | "localization" | "width"
> {
  // `DeepPartial` erases function signatures, which would accept a financial
  // `Time` formatter here.
  readonly localization?: Partial<
    Omit<PriceChartLocalizationOptions, "dateFormat">
  >;
}

/** Host attributes, minus those that would replace or expose the plot. */
type HostAttributes = Omit<
  JSX.HTMLAttributes<HTMLDivElement>,
  "children" | "class" | "innerHTML" | "innerText" | "ref" | "textContent"
>;

export interface NumericAreaChartProps extends HostAttributes {
  /** Finite points, strictly increasing by `x`. Anything else throws. */
  readonly data: readonly NumericPoint[];
  /** Merged into the live chart whenever the object changes. */
  readonly chartOptions?: NumericChartOptions;
  /** Merged into the live series whenever the object changes. */
  readonly areaOptions?: DeepPartial<AreaSeriesOptions>;
  readonly class?: string;
  /**
   * Renders an overlay next to the plot. The accessor holds the point under
   * the crosshair, else the final point, else `undefined` for empty data.
   */
  readonly children?: (
    activePoint: Accessor<NumericPoint | undefined>,
  ) => JSX.Element;
  /** The component owns its element and its chart; it exposes neither. */
  readonly ref?: never;
}

/**
 * `fitContent` only queues a fit for the engine's next frame, and the engine
 * drops it if the chart has no width by then or if options are applied first.
 * This renews the request until a frame has really carried it out.
 */
function createFit(chart: IChartApiBase<number>) {
  const timeScale = chart.timeScale();
  let pending = false;
  let frame = 0;

  const request = () => {
    timeScale.fitContent();
    pending = true;
    cancelAnimationFrame(frame);
    // Queued after the engine's own frame callback, so it runs after the fit.
    frame = requestAnimationFrame(() => {
      pending = chart.paneSize().width === 0;
    });
  };
  const renew = () => {
    if (pending) request();
  };
  timeScale.subscribeSizeChange(renew);

  return {
    request,
    renew,
    dispose: () => {
      cancelAnimationFrame(frame);
      timeScale.unsubscribeSizeChange(renew);
    },
  };
}

/** Effect compute errors are only logged unless they are rethrown. */
function escalate(error: unknown): never {
  throw error;
}

export function NumericAreaChart(props: NumericAreaChartProps): JSX.Element {
  const host = omit(
    props,
    "areaOptions",
    "chartOptions",
    "children",
    "data",
    "ref",
  );
  const points = createMemo(() => assertPlottable(props.data));
  // Derived from `points` so a new dataset drops the point hovered in the old one.
  const [hoveredPoint, setHoveredPoint] = createSignal(
    (): NumericPoint | undefined => {
      points();
      return undefined;
    },
  );
  const activePoint = createMemo(() => hoveredPoint() ?? points().at(-1));

  let plot!: HTMLDivElement;
  let chart: IChartApiBase<number> | undefined;
  let series: ISeriesApi<"Area", number> | undefined;
  let fit: ReturnType<typeof createFit> | undefined;
  let plotted: readonly NumericPoint[] = [];

  // Effects apply in creation order, so the chart exists before anything below
  // updates it. If construction throws, the effects below still run; they must
  // do nothing, or their own failure would mask the original error.
  //
  // Construction takes the initial options because the engine fixes some of
  // them (the color space) for good. Later ones are merged in.
  createEffect(
    () => untrack(() => props.chartOptions),
    (initialOptions) => {
      const created = createOptionsChart(plot, {
        ...initialOptions,
        autoSize: true,
      });
      chart = created;
      series = created.addSeries(AreaSeries);
      const createdFit = createFit(created);
      fit = createdFit;
      const followCrosshair: MouseEventHandler<number> = ({ logical }) => {
        setHoveredPoint(logical === undefined ? undefined : plotted[logical]);
      };
      created.subscribeCrosshairMove(followCrosshair);

      return () => {
        created.unsubscribeCrosshairMove(followCrosshair);
        createdFit.dispose();
        created.remove();
      };
    },
  );

  createEffect(
    () => props.chartOptions ?? {},
    {
      effect: (options) => {
        chart?.applyOptions(options);
        fit?.renew();
      },
      error: escalate,
    },
    { defer: true },
  );

  createEffect(() => props.areaOptions ?? {}, {
    effect: (options) => {
      series?.applyOptions(options);
    },
    error: escalate,
  });

  createEffect(points, {
    effect: (next) => {
      // `setData` can move the crosshair, so its lookup table goes first.
      plotted = next;
      series?.setData(next.map(({ x, y }) => ({ time: x, value: y })));
      fit?.request();
    },
    error: escalate,
  });

  return (
    <div {...host}>
      {/* The engine builds a table of canvases, which reads as empty cells. */}
      <div
        ref={(element) => {
          plot = element;
        }}
        aria-hidden="true"
        style={{ width: "100%", height: "100%" }}
      />
      {props.children?.(activePoint)}
    </div>
  );
}
