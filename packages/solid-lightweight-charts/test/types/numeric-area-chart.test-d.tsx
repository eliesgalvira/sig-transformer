import { LineSeries, type Time } from "lightweight-charts";
import type { Accessor } from "solid-js";
import type { JSX } from "@solidjs/web";
import { describe, expectTypeOf, it } from "vitest";
import {
  NumericAreaChart,
  type NumericAreaChartProps,
  type NumericPoint,
} from "../../src/index.js";
import * as publicApi from "../../src/index.js";

const data: readonly NumericPoint[] = [{ x: 0, y: 1 }];

describe("accepted", () => {
  it("numeric points, options, host attributes and an overlay", () => {
    <NumericAreaChart
      data={data}
      class="host"
      id="chart"
      role="img"
      aria-label="Spectrum"
      data-testid="chart"
      onPointerLeave={() => {}}
      chartOptions={{
        layout: { textColor: "#fff" },
        localization: { precision: 2, timeFormatter: (x) => x.toFixed(2) },
        timeScale: { minBarSpacing: 0.1 },
      }}
      areaOptions={{ lineColor: "#fff", lineWidth: 2 }}
    >
      {(activePoint) => <output>{activePoint()?.y}</output>}
    </NumericAreaChart>;

    expectTypeOf<NumericAreaChartProps["children"]>().toEqualTypeOf<
      | ((activePoint: Accessor<NumericPoint | undefined>) => JSX.Element)
      | undefined
    >();
  });
});

describe("rejected", () => {
  it("time-axis data and options", () => {
    // @ts-expect-error points are { x, y }, not { time, value }
    <NumericAreaChart data={[{ time: 1, value: 2 }]} />;
    // @ts-expect-error x is a number, not a date string
    <NumericAreaChart data={[{ x: "2024-01-01", y: 2 }]} />;
    <NumericAreaChart
      data={data}
      chartOptions={{
        // @ts-expect-error formatters receive numbers, not financial times
        localization: { timeFormatter: (time: Time) => String(time) },
      }}
    />;

    <NumericAreaChart
      data={data}
      // @ts-expect-error the numeric axis has no date format
      chartOptions={{ localization: { dateFormat: "yyyy" } }}
    />;
    <NumericAreaChart
      data={data}
      // @ts-expect-error the numeric axis ignores the time-axis tick formatter
      chartOptions={{ timeScale: { tickMarkFormatter: String } }}
    />;
  });

  it("several series or another series type", () => {
    // @ts-expect-error data is one series, not a list of them
    <NumericAreaChart data={[data, data]} />;
    // @ts-expect-error there is no series collection
    <NumericAreaChart data={data} series={[{ data }]} />;
    // @ts-expect-error the series type is fixed
    <NumericAreaChart data={data} seriesDefinition={LineSeries} />;
    // @ts-expect-error areaOptions configures exactly one series
    <NumericAreaChart data={data} areaOptions={[{ lineWidth: 1 }]} />;
  });

  it("raw handles and engine-owned sizing", () => {
    // @ts-expect-error no element ref
    <NumericAreaChart data={data} ref={() => {}} />;
    // @ts-expect-error no chart handle
    <NumericAreaChart data={data} chartApi={() => {}} />;
    // @ts-expect-error no series handle
    <NumericAreaChart data={data} seriesApi={() => {}} />;
    // @ts-expect-error no ready callback
    <NumericAreaChart data={data} onReady={() => {}} />;
    // @ts-expect-error the overlay receives an accessor, not a chart
    <NumericAreaChart data={data}>{(chart) => chart.timeScale()}</NumericAreaChart>;
    // @ts-expect-error children is a render function
    <NumericAreaChart data={data}>legend</NumericAreaChart>;
    // @ts-expect-error writing host HTML would destroy the plot
    <NumericAreaChart data={data} innerHTML="" />;
    // @ts-expect-error the component always sizes itself to its host
    <NumericAreaChart data={data} chartOptions={{ autoSize: false }} />;
    // @ts-expect-error the component always sizes itself to its host
    <NumericAreaChart data={data} chartOptions={{ width: 100 }} />;

    expectTypeOf(NumericAreaChart).returns.toEqualTypeOf<JSX.Element>();
    expectTypeOf<keyof typeof publicApi>().toEqualTypeOf<"NumericAreaChart">();
  });
});
