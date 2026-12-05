# Signal Workbench

Configure a sampled waveform, generate it, and inspect its Fourier transform. The site also has an exact counterpart at `/ntt/`: a length-8 transform modulo 17, where the fast network is proved equal to the direct sum in Bend 2 and both run in the page.

It is a static site, built with Vite and Solid 2. The transforms run in the browser and nothing leaves it.

## Run it

```sh
pnpm install
pnpm dev       # development server, with /ntt/ next to the workbench
pnpm build     # packages/signal-workbench-solid/dist
pnpm preview   # serves that build
```

## Check it

```sh
pnpm check        # types, lint, unit, browser and end-to-end tests
pnpm check:bend   # the proofs, which need Bend 2.0.39
```

The browser tests need the browsers of the pinned Playwright version. Install them with `pnpm --filter @sig-transformer/signal-workbench-solid exec playwright install`, or point `PLAYWRIGHT_BROWSERS_PATH` at an existing copy. On NixOS that copy is `nixpkgs#playwright-driver.browsers`, when its version matches.

## Layout

| Path | What it is |
| --- | --- |
| [`packages/signal-workbench-solid`](packages/signal-workbench-solid/README.md) | The site |
| [`packages/solid-lightweight-charts`](packages/solid-lightweight-charts/README.md) | The chart component |
| [`experiments/bend2-ntt`](experiments/bend2-ntt/README.md) | The Bend 2 proofs behind `/ntt/` |
| [`docs`](docs/bend2-product-opportunities.md) | Where the proofs could take the product |

## To do

- Let users paste an array of numbers and see its transform.
