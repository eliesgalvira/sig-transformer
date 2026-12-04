import { ColorType } from "lightweight-charts";
import type {
  NumericAreaChartProps,
  NumericChartOptions,
  NumericPoint,
} from "../../src/index.js";

/** The sampled sinc the site opens with: 4001 fractional sample positions. */
export const inputSignal: readonly NumericPoint[] = Array.from(
  { length: 4001 },
  (_, index) => {
    const x = Math.round((-20 + index * 0.01) * 1e5) / 1e5;
    const angle = Math.PI * x;
    return { x, y: angle === 0 ? 1 : Math.sin(angle) / angle };
  },
);

/** Its spectrum as the site plots it: frequencies spaced 1 / (8192 * 0.01). */
export const fftOutput: readonly NumericPoint[] = Array.from(
  { length: 655 },
  (_, index) => {
    const x = (index - 327) / 81.92;
    return { x, y: 1 / (1 + (2 * x) ** 16) };
  },
);

export const palettes = {
  dark: { text: "#ffffff", background: "#17181f", line: "#d5b8f9" },
  cream: { text: "#352c29", background: "#f7efe2", line: "#8e5d76" },
} as const;

type Palette = (typeof palettes)[keyof typeof palettes];

/** Every chart option the site sets that exists on a numeric axis. */
export function siteChartOptions(
  palette: Palette,
  isSmallScreen = false,
): NumericChartOptions {
  return {
    layout: {
      textColor: palette.text,
      background: { type: ColorType.Solid, color: palette.background },
      attributionLogo: false,
    },
    localization: {
      precision: 2,
      timeFormatter: (x) => x.toFixed(2),
    },
    crosshair: { horzLine: { visible: false, labelVisible: false } },
    grid: { vertLines: { visible: false }, horzLines: { visible: false } },
    timeScale: {
      minBarSpacing: 0.1,
      fixLeftEdge: true,
      fixRightEdge: true,
      timeVisible: true,
      borderVisible: false,
    },
    rightPriceScale: {
      visible: !isSmallScreen,
      scaleMargins: { top: 0.4, bottom: 0.15 },
      borderVisible: false,
    },
    handleScroll: true,
    handleScale: true,
  };
}

/** Every area option the site sets. */
export function siteAreaOptions(
  palette: Palette,
): NonNullable<NumericAreaChartProps["areaOptions"]> {
  return {
    topColor: palette.line,
    bottomColor: "rgba(143, 67, 234, 0.33)",
    lineColor: palette.line,
    lineWidth: 2,
    priceLineVisible: false,
    lastValueVisible: false,
    priceFormat: { type: "price", precision: 3, minMove: 0.001 },
  };
}
