import { render } from "@solidjs/web";
import { Errored, flush } from "solid-js";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import { SignalWorkbenchCharts } from "../../src/signal-workbench-charts.jsx";
import {
  createSignalWorkbench,
  type SignalWorkbench,
} from "../../src/signal-workbench.js";
import "../../src/styles.css";

let root: HTMLElement;
let dispose: () => void;
let workbench: SignalWorkbench;

const frame = () =>
  new Promise<void>((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        resolve();
      });
    });
  });

beforeEach(async () => {
  await page.viewport(1440, 1000);
  root = document.createElement("div");
  root.style.cssText = "width: 920px; height: 710px; background: #17181f";
  document.body.append(root);
  dispose = render(() => {
    workbench = createSignalWorkbench();
    return (
      <Errored fallback={(error) => <p role="alert">{String(error())}</p>}>
        <SignalWorkbenchCharts workbench={workbench} />
      </Errored>
    );
  }, root);
  flush();
  await frame();
});

afterEach(async () => {
  dispose();
  expect(root.childElementCount).toBe(0);
  root.remove();
  await userEvent.unhover(document.body);
});

const inputChart = () =>
  page.getByRole("group", { name: "Sampled input signal" });
const outputChart = (name: string) =>
  page.getByRole("group", { name: `Transform output, ${name.toLowerCase()}` });
const option = (name: string) => page.getByRole("radio", { name });
const choose = (name: string) =>
  page.getByText(name, { exact: true }).click();

interface Chart {
  element: () => Element;
}

function part(chart: Chart, selector: string): HTMLElement {
  const element = chart.element().querySelector<HTMLElement>(selector);
  if (element === null) throw new Error(`Missing ${selector}`);
  return element;
}

function legend(chart: Chart) {
  return {
    latex: part(chart, "annotation").textContent,
    value: part(chart, "[data-legend=value]").textContent,
    coordinate: part(chart, "[data-legend=coordinate]").textContent,
  };
}

const canvases = () => [...root.querySelectorAll("canvas")];

function background(chart: Chart): number[] {
  const canvas = part(chart, "td:nth-child(2) canvas") as HTMLCanvasElement;
  const pixel = canvas.getContext("2d")?.getImageData(5, 5, 1, 1).data;
  return [...(pixel ?? [])].slice(0, 3);
}

async function hoverAt(chart: Chart, fraction: number): Promise<void> {
  const plot = part(chart, "td:nth-child(2)");
  const { width, height } = plot.getBoundingClientRect();
  await userEvent.hover(plot, {
    position: { x: width * fraction, y: height / 2 },
  });
  await frame();
}

describe("legends", () => {
  it("shows both formulas with the final point of each chart", () => {
    expect(root.querySelectorAll(".tv-lightweight-charts")).toHaveLength(2);
    expect(legend(inputChart())).toEqual({
      latex: expect.stringContaining(String.raw`\text{sinc}`) as string,
      value: "0.000",
      coordinate: "20.00",
    });
    expect(legend(outputChart("Modulus"))).toEqual({
      latex: String.raw`|\mathcal{F}| = |A| \cdot \Pi \left(\frac{f}{f_0}\right)`,
      value: "0.000",
      coordinate: "3.98",
    });
  });

  it("renders formulas with the bundled KaTeX fonts only", async () => {
    await document.fonts.ready;
    const loaded = [...document.fonts].filter(
      (font) => font.status === "loaded",
    );

    expect(loaded.map(({ family }) => family)).toContain("KaTeX_Main");
    expect(document.querySelector("script[src*='//cdn']")).toBeNull();
    expect("MathJax" in window).toBe(false);
  });

  it("follows the crosshair of each chart separately", async () => {
    await hoverAt(inputChart(), 0.5);
    expect(legend(inputChart()).coordinate).toMatch(/^-?0\.0\d$/);
    expect(Number(legend(inputChart()).value)).toBeGreaterThan(0.99);
    expect(legend(outputChart("Modulus")).coordinate).toBe("3.98");

    await hoverAt(outputChart("Modulus"), 0.5);
    expect(legend(inputChart()).coordinate).toBe("20.00");
    expect(Number(legend(outputChart("Modulus")).value)).toBeCloseTo(1, 1);

    await page.getByText("Modulus", { exact: true }).hover();
    await frame();
    expect(legend(outputChart("Modulus")).coordinate).toBe("3.98");
  });

  it("does not rebuild the formula while the crosshair moves", async () => {
    const formula = part(inputChart(), ".katex");

    await hoverAt(inputChart(), 0.3);
    await hoverAt(inputChart(), 0.6);

    expect(part(inputChart(), ".katex")).toBe(formula);
  });
});

describe("output picker", () => {
  it("switches the output chart without touching the canvases", async () => {
    const before = canvases();
    const input = legend(inputChart());

    await choose("Real");
    await expect.element(option("Real")).toBeChecked();
    await expect.element(option("Modulus")).not.toBeChecked();
    expect(legend(outputChart("Real")).latex).toContain(String.raw`\Re`);

    await choose("Imaginary");
    expect(legend(outputChart("Imaginary")).latex).toBe(
      String.raw`\Im(\mathcal{F}) = 0`,
    );
    await hoverAt(outputChart("Imaginary"), 0.5);
    expect(legend(outputChart("Imaginary")).value).toBe("0.000");

    expect(canvases()).toEqual(before);
    expect(legend(inputChart())).toEqual(input);
  });

  it("returns to the modulus when a signal is generated", async () => {
    await choose("Real");
    workbench.generate();
    flush();

    await expect.element(option("Modulus")).toBeChecked();
  });
});

describe("descriptions", () => {
  it("say in words what the canvases show", async () => {
    const description = (chart: Chart) =>
      chart.element().getAttribute("aria-description");
    expect(description(inputChart())).toBe(
      "4001 points from -20.00 to 20.00 seconds, with values between -0.217 and 1.000.",
    );
    expect(description(outputChart("Modulus"))).toMatch(
      /^327 points from -3\.98 to 3\.98 hertz/,
    );

    workbench.editDraft({ waveform: "cos", amplitude: "3" });
    workbench.generate();
    flush();
    await frame();
    expect(description(inputChart())).toContain("between -3.000 and 3.000");
  });
});

describe("theme", () => {
  it("repaints the same canvases", async () => {
    const before = canvases();
    expect(background(inputChart())).toEqual([0x17, 0x18, 0x1f]);

    workbench.setTheme("cream");
    flush();
    await frame();

    expect(background(inputChart())).toEqual([0xf7, 0xef, 0xe2]);
    expect(background(outputChart("Modulus"))).toEqual([0xf7, 0xef, 0xe2]);
    expect(canvases()).toEqual(before);

    workbench.setTheme("dark");
    flush();
    await frame();
    expect(background(inputChart())).toEqual([0x17, 0x18, 0x1f]);
    expect(canvases()).toEqual(before);
  });
});

describe("generation", () => {
  it("replaces both datasets and formulas on the same canvases", async () => {
    const before = canvases();

    workbench.editDraft({ waveform: "cos", start: "-5", end: "5" });
    workbench.generate();
    flush();
    await frame();

    expect(legend(inputChart()).latex).toContain(String.raw`\cos`);
    expect(legend(inputChart()).coordinate).toBe("5.00");
    await hoverAt(inputChart(), 0.001);
    expect(legend(inputChart()).coordinate).toMatch(/^-(5\.00|4\.99)$/);
    expect(canvases()).toEqual(before);
  });

  it("keeps the charts when the draft is refused", () => {
    const before = [legend(inputChart()), legend(outputChart("Modulus"))];

    workbench.editDraft({ waveform: "cos", interval: "9" });
    workbench.generate();
    flush();

    expect(workbench.draftError()?.field).toBe("interval");
    expect([legend(inputChart()), legend(outputChart("Modulus"))]).toEqual(
      before,
    );
    expect(root.querySelector("[role=alert]")).toBeNull();
  });
});

describe("resizing", () => {
  it.each([500, 1300])("keeps both charts whole at %ipx", async (width) => {
    const before = canvases();

    root.style.width = `${width}px`;
    await expect
      .poll(() => part(inputChart(), "table").getBoundingClientRect().width)
      .toBe(width - 32);
    await frame();

    for (const [chart, start, end] of [
      [inputChart(), -20, 20],
      [outputChart("Modulus"), -3.98, 3.98],
    ] as const) {
      await hoverAt(chart, 0.002);
      expect(Number(legend(chart).coordinate)).toBeCloseTo(start, 0);
      await hoverAt(chart, 0.998);
      expect(Number(legend(chart).coordinate)).toBeCloseTo(end, 0);
    }
    expect(canvases()).toEqual(before);
  });
});

describe("small screens", () => {
  it("drop the price axis while keeping the plots", async () => {
    const plot = part(inputChart(), "td:nth-child(2) canvas");
    const plotWidth = () =>
      part(inputChart(), "td:nth-child(2)").getBoundingClientRect().width;
    const chartWidth = part(inputChart(), "table").getBoundingClientRect().width;
    expect(plotWidth()).toBeLessThan(chartWidth);

    await page.viewport(390, 844);

    await expect.poll(plotWidth).toBe(chartWidth);
    expect(part(inputChart(), "td:nth-child(2) canvas")).toBe(plot);
  });
});
