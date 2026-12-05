import type {
  NumericAreaChartProps,
  NumericChartOptions,
} from "@sig-transformer/solid-lightweight-charts";
import { ColorType } from "lightweight-charts";
import type { WorkbenchTheme } from "./workbench-storage.js";


interface ChartPalette {
  readonly text: string;
  readonly background: string;
  readonly line: string;
  readonly inputFill: string;
  readonly outputFill: string;
}

const palettes: Record<WorkbenchTheme, ChartPalette> = {
  dark: {
    text: "#ffffff",
    background: "#17181f",
    line: "#d5b8f9",
    inputFill: "rgba(213, 184, 249, 0.5)",
    outputFill: "rgba(143, 67, 234, 0.33)",
  },
  cream: {
    text: "#352c29",
    background: "#f7efe2",
    line: "#8e5d76",
    inputFill: "rgba(142, 93, 118, 0.22)",
    outputFill: "rgba(142, 93, 118, 0.16)",
  },
};

const COORDINATE_DECIMALS = 2;
const VALUE_DECIMALS = 3;

/** Formats a sample time or a frequency. */
export function formatCoordinate(x: number): string {
  // Rounding first turns values like -0.001 into "0.00" instead of "-0.00".
  return (Math.round(x * 100) / 100).toFixed(COORDINATE_DECIMALS);
}

export function formatValue(y: number): string {
  return y.toFixed(VALUE_DECIMALS);
}

export function getChartOptions(
  theme: WorkbenchTheme,
  isSmallScreen: boolean,
): NumericChartOptions {
  const palette = palettes[theme];

  return {
    layout: {
      textColor: palette.text,
      background: { type: ColorType.Solid, color: palette.background },
      attributionLogo: false,
    },
    localization: {
      // Axis ticks use the precision; the crosshair label uses the formatter.
      precision: COORDINATE_DECIMALS,
      timeFormatter: formatCoordinate,
    },
    crosshair: { horzLine: { visible: false, labelVisible: false } },
    grid: { vertLines: { visible: false }, horzLines: { visible: false } },
    timeScale: {
      minBarSpacing: 0.1,
      fixLeftEdge: true,
      fixRightEdge: true,
      // Without this, shrinking the window crops the signal.
      lockVisibleTimeRangeOnResize: true,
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

export function getAreaOptions(
  theme: WorkbenchTheme,
  chart: "input" | "output",
): NonNullable<NumericAreaChartProps["areaOptions"]> {
  const palette = palettes[theme];

  return {
    topColor: palette.line,
    bottomColor: chart === "input" ? palette.inputFill : palette.outputFill,
    lineColor: palette.line,
    lineWidth: 2,
    priceLineVisible: false,
    lastValueVisible: false,
    priceFormat: {
      type: "price",
      precision: VALUE_DECIMALS,
      minMove: 10 ** -VALUE_DECIMALS,
    },
  };
}
