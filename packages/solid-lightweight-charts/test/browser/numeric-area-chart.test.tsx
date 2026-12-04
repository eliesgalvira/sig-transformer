import { createSignal, Errored, flush, Show } from "solid-js";
import { render, type JSX } from "@solidjs/web";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import * as engine from "lightweight-charts";
import {
  NumericAreaChart,
  type NumericChartOptions,
  type NumericPoint,
} from "../../src/index.js";
import {
  fftOutput,
  inputSignal,
  palettes,
  siteAreaOptions,
  siteChartOptions,
} from "./fixture.js";

// Observes the real engine; every implementation is kept.
vi.mock("lightweight-charts", { spy: true });

let root: HTMLElement;
let dispose: (() => void) | undefined;

beforeEach(() => {
  root = document.createElement("div");
  document.body.append(root);
});

afterEach(async () => {
  dispose?.();
  dispose = undefined;
  root.remove();
  vi.clearAllMocks();
  await userEvent.unhover(document.body);
});

function mount(view: () => JSX.Element): void {
  dispose = render(view, root);
  flush();
}

function query(selector: string): HTMLElement {
  const element = root.querySelector<HTMLElement>(selector);
  if (element === null) throw new Error(`Missing ${selector}`);
  return element;
}

const frame = () =>
  new Promise<void>((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  });

/** The real engine's chart, reachable only through the module spy. */
function firstChart(): engine.IChartApiBase<number> {
  const [result] = vi.mocked(engine.createOptionsChart).mock.results;
  if (result?.type !== "return") throw new Error("Missing chart");
  return result.value;
}

async function expectFitted(data: readonly NumericPoint[]): Promise<void> {
  const range = () => firstChart().timeScale().getVisibleLogicalRange();
  await expect.poll(() => range()?.from).toBeCloseTo(0, 0);
  expect(range()?.to).toBeCloseTo(data.length - 1, 0);
}

const overlay = () => JSON.parse(query("output").textContent) as unknown;

/** The largest canvas belongs to the plot; the others are the two axes. */
function plotCanvas(): HTMLCanvasElement {
  const area = (canvas: HTMLCanvasElement) => canvas.width * canvas.height;
  const [largest] = [...root.querySelectorAll("canvas")].sort(
    (a, b) => area(b) - area(a),
  );
  if (largest === undefined) throw new Error("Missing canvas");
  return largest;
}

function pixelAt(x: number, y: number): string {
  // Canvas layers stack: the plot itself is painted on the first.
  const canvas = query("td:nth-child(2) canvas") as HTMLCanvasElement;
  const context = canvas.getContext("2d");
  if (context === null) throw new Error("Missing 2d context");
  const [r = 0, g = 0, b = 0] = context.getImageData(x, y, 1, 1).data;
  return `#${[r, g, b].map((c) => c.toString(16).padStart(2, "0")).join("")}`;
}

function paintedRows(x: number, background: string): number {
  const { height } = query("td:nth-child(2) canvas") as HTMLCanvasElement;
  let count = 0;
  for (let y = 0; y < height; y += 1) {
    if (pixelAt(x, y) !== background) count += 1;
  }
  return count;
}

async function hover(x: number): Promise<void> {
  await userEvent.hover(query("td:nth-child(2)"), { position: { x, y: 120 } });
  await frame();
}

function Chart(props: {
  data: readonly NumericPoint[];
  chartOptions?: NumericChartOptions;
  areaOptions?: ReturnType<typeof siteAreaOptions>;
}) {
  return (
    <NumericAreaChart
      data={props.data}
      chartOptions={props.chartOptions ?? siteChartOptions(palettes.dark)}
      areaOptions={props.areaOptions ?? siteAreaOptions(palettes.dark)}
      style={{ width: "800px", height: "300px", position: "relative" }}
    >
      {(activePoint) => <output>{JSON.stringify(activePoint() ?? null)}</output>}
    </NumericAreaChart>
  );
}

describe("rendering", () => {
  it.each([
    ["input signal", inputSignal],
    ["FFT output", fftOutput],
  ])("paints the %s and exposes its final point", async (_, data) => {
    mount(() => <Chart data={data} />);
    await frame();

    expect(overlay()).toEqual(data.at(-1));
    expect(plotCanvas().getBoundingClientRect().width).toBeGreaterThan(700);
    expect(paintedRows(300, palettes.dark.background)).toBeGreaterThan(5);
    expect(engine.createOptionsChart).toHaveBeenCalledOnce();
  });

  it("exposes undefined for empty data and recovers when data arrives", async () => {
    const [data, setData] = createSignal<readonly NumericPoint[]>([]);
    mount(() => <Chart data={data()} />);
    await frame();

    expect(overlay()).toBeNull();
    expect(paintedRows(300, palettes.dark.background)).toBe(0);

    setData(fftOutput);
    flush();
    await frame();
    expect(overlay()).toEqual(fftOutput.at(-1));
    expect(paintedRows(300, palettes.dark.background)).toBeGreaterThan(5);

    setData([]);
    flush();
    expect(overlay()).toBeNull();
  });

  it("renders without options or an overlay", async () => {
    mount(() => (
      <NumericAreaChart data={fftOutput} style="width: 400px; height: 200px" />
    ));
    await frame();

    expect(plotCanvas().getBoundingClientRect().width).toBeGreaterThan(300);
  });

  it("forwards host attributes and events reactively", async () => {
    const [label, setLabel] = createSignal("Sampled input");
    const onPointerEnter = vi.fn();
    mount(() => (
      <NumericAreaChart
        data={fftOutput}
        id="input-chart"
        class="chart-host"
        role="img"
        aria-label={label()}
        data-chart="input"
        style={{ width: "400px", height: "200px" }}
        onPointerEnter={onPointerEnter}
      />
    ));
    const host = query("#input-chart");

    expect(host.className).toBe("chart-host");
    expect(host.getAttribute("role")).toBe("img");
    expect(host.getAttribute("aria-label")).toBe("Sampled input");
    expect(host.dataset["chart"]).toBe("input");
    expect(host.querySelector(".tv-lightweight-charts")).not.toBeNull();
    for (const own of ["data", "chartoptions", "areaoptions"]) {
      expect(host.hasAttribute(own)).toBe(false);
    }

    setLabel("Spectrum");
    flush();
    expect(host.getAttribute("aria-label")).toBe("Spectrum");

    await userEvent.hover(host);
    expect(onPointerEnter).toHaveBeenCalled();
  });

  it("keeps the plot when the overlay swaps its own nodes", () => {
    const [detailed, setDetailed] = createSignal(false);
    mount(() => (
      <NumericAreaChart data={fftOutput} style="width: 400px; height: 200px">
        {(activePoint) => (
          <Show when={detailed()} fallback={<b>{activePoint()?.x}</b>}>
            <i>{activePoint()?.y}</i>
          </Show>
        )}
      </NumericAreaChart>
    ));
    const canvas = plotCanvas();

    setDetailed(true);
    flush();

    expect(query("i").textContent).toBe(String(fftOutput.at(-1)?.y));
    expect(plotCanvas()).toBe(canvas);
  });
});

describe("crosshair", () => {
  it("exposes the hovered point and restores the final one on leave", async () => {
    mount(() => <Chart data={fftOutput} />);
    await frame();
    const width = query("td:nth-child(2)").getBoundingClientRect().width;

    await hover(width / 2);
    const middle = overlay() as NumericPoint;
    expect(fftOutput).toContainEqual(middle);
    expect(Math.abs(middle.x)).toBeLessThan(0.05);

    await hover(width / 4);
    const quarter = overlay() as NumericPoint;
    expect(fftOutput).toContainEqual(quarter);
    expect(quarter.x).toBeCloseTo(-2, 1);

    await userEvent.unhover(query("td:nth-child(2)"));
    await frame();
    expect(overlay()).toEqual(fftOutput.at(-1));
  });

  it("exposes x = 0, which is falsy", async () => {
    const data = [-1, 0, 1].map((x) => ({ x, y: x + 2 }));
    mount(() => <Chart data={data} />);
    await frame();

    await hover(query("td:nth-child(2)").getBoundingClientRect().width / 2);

    expect(overlay()).toEqual({ x: 0, y: 2 });
  });
});

describe("data replacement", () => {
  it("redraws, refits the new range and discards user zoom", async () => {
    const [data, setData] = createSignal(inputSignal);
    mount(() => <Chart data={data()} />);
    await frame();
    const canvas = plotCanvas();
    const before = canvas.toDataURL();
    const plot = query("td:nth-child(2)");

    await hover(1);
    expect((overlay() as NumericPoint).x).toBeLessThan(-19.9);

    const { left, top, width } = plot.getBoundingClientRect();
    for (let step = 0; step < 5; step += 1) {
      plot.dispatchEvent(
        new WheelEvent("wheel", {
          deltaY: -300,
          clientX: left + width / 2,
          clientY: top + 120,
          bubbles: true,
          cancelable: true,
        }),
      );
    }
    await frame();
    await hover(2);
    expect((overlay() as NumericPoint).x).toBeGreaterThan(-19);

    await userEvent.unhover(plot);
    setData(fftOutput);
    flush();
    expect(overlay()).toEqual(fftOutput.at(-1));
    await frame();

    expect(plotCanvas()).toBe(canvas);
    expect(canvas.toDataURL()).not.toBe(before);
    await hover(1);
    expect((overlay() as NumericPoint).x).toBeCloseTo(fftOutput[0]?.x ?? 0, 1);
    await hover(width - 2);
    expect((overlay() as NumericPoint).x).toBeCloseTo(
      fftOutput.at(-1)?.x ?? 0,
      1,
    );
    expect(engine.createOptionsChart).toHaveBeenCalledOnce();
  });

  it("never shows a point from the replaced dataset while hovering", async () => {
    const [data, setData] = createSignal(inputSignal);
    mount(() => <Chart data={data()} />);
    await frame();
    await hover(200);
    expect(inputSignal).toContainEqual(overlay());

    setData([
      { x: 100, y: 1 },
      { x: 101, y: 2 },
    ]);
    flush();
    expect((overlay() as NumericPoint).x).toBeGreaterThanOrEqual(100);
    await frame();
    expect((overlay() as NumericPoint).x).toBeGreaterThanOrEqual(100);
  });
});

describe("options", () => {
  it("restyles and resizes the live chart without replacing a canvas", async () => {
    const [theme, setTheme] = createSignal<keyof typeof palettes>("dark");
    const [small, setSmall] = createSignal(false);
    mount(() => (
      <Chart
        data={fftOutput}
        chartOptions={siteChartOptions(palettes[theme()], small())}
        areaOptions={siteAreaOptions(palettes[theme()])}
      />
    ));
    await frame();
    const canvases = [...root.querySelectorAll("canvas")];
    const plot = query("td:nth-child(2) canvas");
    expect(pixelAt(5, 5)).toBe(palettes.dark.background);
    const plotWidth = query("td:nth-child(2)").getBoundingClientRect().width;
    expect(plotWidth).toBeLessThan(800);

    setTheme("cream");
    flush();
    await frame();
    expect(pixelAt(5, 5)).toBe(palettes.cream.background);
    expect([...root.querySelectorAll("canvas")]).toEqual(canvases);

    setSmall(true);
    flush();
    await frame();
    expect(query("td:nth-child(2)").getBoundingClientRect().width).toBe(800);
    // Hiding the price axis removes the axis canvases; the plot keeps its own.
    expect(query("td:nth-child(2) canvas")).toBe(plot);
    expect(engine.createOptionsChart).toHaveBeenCalledOnce();
  });

  it("keeps user zoom when only options change", async () => {
    const [theme, setTheme] = createSignal<keyof typeof palettes>("dark");
    mount(() => (
      <Chart
        data={fftOutput}
        chartOptions={siteChartOptions(palettes[theme()])}
      />
    ));
    const chart = firstChart();
    const zoomed = { from: 100, to: 200 };
    chart.timeScale().setVisibleLogicalRange(zoomed);
    await frame();

    setTheme("cream");
    flush();
    await frame();

    const range = chart.timeScale().getVisibleLogicalRange();
    expect(range?.from).toBeCloseTo(zoomed.from, 0);
    expect(range?.to).toBeCloseTo(zoomed.to, 0);
  });

  it("formats horizontal ticks with the configured precision", () => {
    mount(() => <Chart data={fftOutput} />);
    const chart = firstChart();

    expect(chart.horzBehaviour().formatHorzItem(chart.horzBehaviour().convertHorzItemToInternal(1.5))).toBe("1.50");
  });

  it.each([
    ["hidden", "display: none; width: 800px; height: 300px"],
    ["without width", "width: 0; height: 300px"],
    ["without height", "width: 800px; height: 0"],
  ])("fits the data once a host mounted %s has a size", async (_, initial) => {
    const [style, setStyle] = createSignal(initial);
    mount(() => (
      <NumericAreaChart data={fftOutput} style={style()} />
    ));
    await frame();

    setStyle("width: 800px; height: 300px");
    flush();

    await expectFitted(fftOutput);
  });

  it("fits the data when options change before the first frame", async () => {
    const [theme, setTheme] = createSignal<keyof typeof palettes>("dark");
    mount(() => (
      <Chart
        data={inputSignal}
        chartOptions={siteChartOptions(palettes[theme()])}
      />
    ));

    setTheme("cream");
    flush();

    await frame();
    await expectFitted(inputSignal);
  });

  it("follows the size of its host", async () => {
    const [width, setWidth] = createSignal(800);
    mount(() => (
      <NumericAreaChart
        data={fftOutput}
        style={{ width: `${width()}px`, height: "300px" }}
      />
    ));
    await frame();
    const canvas = plotCanvas();

    setWidth(400);
    flush();

    await expect
      .poll(() => query("table").getBoundingClientRect().width)
      .toBe(400);
    expect(plotCanvas()).toBe(canvas);
  });
});

describe("invalid input reaches the error boundary", () => {
  const invalid: readonly [string, readonly NumericPoint[], RegExp][] = [
    ["NaN x", [{ x: Number.NaN, y: 0 }], /data\[0\] must have finite/],
    ["infinite x", [{ x: -Infinity, y: 0 }], /data\[0\] must have finite/],
    ["NaN y", [{ x: 0, y: 0 }, { x: 1, y: Number.NaN }], /data\[1\] must have/],
    ["infinite y", [{ x: 0, y: Infinity }], /data\[0\] must have finite/],
    ["unsorted x", [{ x: 1, y: 0 }, { x: 0, y: 0 }], /strictly increasing/],
    ["duplicate x", [{ x: 1, y: 0 }, { x: 1, y: 1 }], /strictly increasing/],
  ];

  it.each(invalid)("%s on mount, with no overlay", (_, data, message) => {
    mount(() => (
      <Errored fallback={(error) => <p>{String(error())}</p>}>
        <NumericAreaChart data={data} style="width: 400px; height: 200px" />
      </Errored>
    ));

    expect(query("p").textContent).toMatch(message);
    expect(root.querySelector("canvas")).toBeNull();
  });

  it.each(invalid)("%s on replacement, and heals", async (_, bad, message) => {
    const [data, setData] = createSignal<readonly NumericPoint[]>(fftOutput);
    mount(() => (
      <Errored fallback={(error) => <p>{String(error())}</p>}>
        <Chart data={data()} />
      </Errored>
    ));
    await frame();

    setData(bad);
    flush();
    expect(query("p").textContent).toMatch(message);
    expect(root.querySelector("canvas")).toBeNull();

    setData(inputSignal);
    flush();
    await frame();
    expect(root.querySelector("p")).toBeNull();
    expect(root.querySelectorAll(".tv-lightweight-charts")).toHaveLength(1);
    expect(overlay()).toEqual(inputSignal.at(-1));
    expect(paintedRows(300, palettes.dark.background)).toBeGreaterThan(5);
  });

  const rejected: NumericChartOptions = {
    rightPriceScale: { scaleMargins: { top: 2, bottom: 0 } },
  };

  it("options the engine rejects on mount", () => {
    mount(() => (
      <Errored fallback={(error) => <p>{String(error())}</p>}>
        <Chart data={fftOutput} chartOptions={rejected} />
      </Errored>
    ));

    expect(query("p").textContent).toMatch(/Invalid top margin/);
    expect(document.querySelector(".tv-lightweight-charts")).toBeNull();
  });

  it("options the engine rejects on update", () => {
    const [options, setOptions] = createSignal<NumericChartOptions>({});
    mount(() => (
      <Errored fallback={(error) => <p>{String(error())}</p>}>
        <Chart data={fftOutput} chartOptions={options()} />
      </Errored>
    ));

    setOptions(rejected);
    flush();

    expect(query("p").textContent).toMatch(/Invalid top margin/);
    expect(document.querySelector(".tv-lightweight-charts")).toBeNull();
  });
});

describe("lifetime", () => {
  it("releases the chart on unmount and starts afresh on remount", async () => {
    const observe = vi.spyOn(ResizeObserver.prototype, "observe");
    const disconnect = vi.spyOn(ResizeObserver.prototype, "disconnect");
    const [mounted, setMounted] = createSignal(true);
    mount(() => (
      <Show when={mounted()}>
        <Chart data={fftOutput} />
      </Show>
    ));
    await frame();
    const first = firstChart();
    const remove = vi.spyOn(first, "remove");
    const unsubscribe = vi.spyOn(first, "unsubscribeCrosshairMove");

    setMounted(false);
    flush();
    expect(root.childElementCount).toBe(0);
    expect(document.querySelector(".tv-lightweight-charts")).toBeNull();
    expect(unsubscribe).toHaveBeenCalledOnce();
    expect(remove).toHaveBeenCalledOnce();
    expect(observe).toHaveBeenCalled();
    expect(new Set(disconnect.mock.contexts)).toEqual(
      new Set(observe.mock.contexts),
    );

    setMounted(true);
    flush();
    await frame();
    expect(engine.createOptionsChart).toHaveBeenCalledTimes(2);
    expect(root.querySelectorAll(".tv-lightweight-charts")).toHaveLength(1);
    await hover(200);
    expect(fftOutput).toContainEqual(overlay());

    dispose?.();
    dispose = undefined;
    expect(root.childElementCount).toBe(0);
    expect(document.querySelector(".tv-lightweight-charts")).toBeNull();
    expect(remove).toHaveBeenCalledOnce();
    observe.mockRestore();
    disconnect.mockRestore();
  });

  it("releases the chart when unmounted behind an error fallback", () => {
    const [data, setData] = createSignal<readonly NumericPoint[]>(fftOutput);
    mount(() => (
      <Errored fallback={(error) => <p>{String(error())}</p>}>
        <Chart data={data()} />
      </Errored>
    ));
    const chart = firstChart();
    const remove = vi.spyOn(chart, "remove");

    setData([{ x: Number.NaN, y: 0 }]);
    flush();
    dispose?.();
    dispose = undefined;

    expect(remove).toHaveBeenCalledOnce();
    expect(engine.createOptionsChart).toHaveBeenCalledOnce();
  });
});
