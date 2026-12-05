# Signal Workbench

A static site with two pages, built with Vite and Solid 2. There is no server and no asynchronous state. `GLOSSARY.md` defines the domain words and `PRODUCT.md` the product.

- `packages/signal-workbench-solid`: the site. `/` is the workbench and `/ntt/` the exact transform.
- `packages/solid-lightweight-charts`: `NumericAreaChart`, which owns the chart engine and knows nothing about the site.
- `experiments/bend2-ntt`: the Bend 2 proofs, and the generated module and manifest that `/ntt/` imports.

## Solid 2

Solid 2 is not React and not Solid 1. Read `packages/signal-workbench-solid/node_modules/solid-js/CHEATSHEET.md` before writing components.

## State

- The workbench has five writable signals, all in `signal-workbench.ts`: draft, Committed Signal, draft error, output type and theme. Everything else is a memo.
- Each state has one owner. Native controls carry `autocomplete="off"`, or the browser restores values that the signals do not have. The browser owns whether a popover is open, the media query owns the viewport, and `workbench-storage.ts` owns the single localStorage document. Only `workbench-theme.js`, which runs before the first paint, also reads it.
- Do not add loading states, async memos or a second storage.

## Interface

- **Browser support:** use Baseline features and, with a clean fallback in CSS, newer ones such as anchor positioning. No polyfills.
- The controls are native elements, popovers and the few ARIA patterns the site needs. Do not add a UI library.
- Colors are the `--wb-*` tokens in `styles.css`, shared by both pages. The canvases cannot read them, so `chart-presentation.ts` repeats five per theme.
- Target WCAG AA. `test/e2e` holds the keyboard, focus and dismissal contracts and runs in Chromium, Firefox and WebKit.

## Checks

`pnpm check` runs types, lint, unit, browser and end-to-end tests over both packages. `pnpm check:bend` verifies the proofs and needs Bend 2.
