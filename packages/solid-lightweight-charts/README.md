# @sig-transformer/solid-lightweight-charts

One Solid 2 component, `NumericAreaChart`, which draws a single area series over
a numeric horizontal axis and owns the whole Lightweight Charts lifecycle.

```tsx
<NumericAreaChart
  aria-label="Spectrum"
  style={{ position: "relative", height: "300px" }}
  data={points()}
  chartOptions={{ localization: { precision: 2 } }}
  areaOptions={{ lineColor: "#d5b8f9" }}
>
  {(activePoint) => <output>{activePoint()?.y}</output>}
</NumericAreaChart>
```

- `data` must be finite and strictly increasing by `x`. Anything else throws to
  the nearest `<Errored>`, as do options the engine rejects.
- A new `data` array redraws, refits and discards the user's zoom. New options
  do not.
- Options are merged into the live chart. Omitting a key keeps its last value.
- The overlay sees the point under the crosshair, else the final point, else
  `undefined` when there is no data.
- The host needs a height. The chart follows its size.

## Engine behavior worth knowing (5.0.9)

- `createOptionsChart` ignores `timeScale.tickMarkFormatter`, so the types reject
  it. Ticks use `localization.precision`, which defaults to no decimals. The
  crosshair label does use `localization.timeFormatter`.
- Tick positions favor multiples of 5, 10, 25, 50 and 100, unlike the time axis.
- The development build throws for `|y|` above about 9.007e13. The production
  build draws such values.

## Packaging

`@solidjs/web` is a peer because Solid 2 moved the DOM renderer out of
`solid-js`, and compiled JSX imports it. The `solid` export is JSX source for
Solid-aware bundlers, `default` is compiled for browsers, and `node`, `worker`
and `deno` are compiled for servers.

## Tests

`pnpm test` needs the Chromium of the pinned Playwright version. Install it with
`pnpm exec playwright install chromium-headless-shell`, or point
`PLAYWRIGHT_BROWSERS_PATH` at an existing copy.
