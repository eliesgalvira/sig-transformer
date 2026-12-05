# The Signal Workbench site

Two static pages that share a shell, a theme and one localStorage document.

## The graph

Everything the workbench shows derives synchronously from five signals in `src/signal-workbench.ts`:

```text
draft ──► field labels, help and limits
  │ generate() ──► draftError, when the draft is refused
  ▼
committedSignal ──► samples and spectrum ──► selected points ──► charts
                └─► formulas                      ▲
outputType ───────────────────────────────────────┘
theme ──► document attribute and chart palettes
```

Each chart adds its own cursor. Whether a popover or a step of the proof is open is the browser's state, not a signal. The active option of the waveform list lives in the trigger's `aria-activedescendant`, which only `waveform-select.tsx` writes.

## Pieces

| Files in `src` | What they own |
| --- | --- |
| `workbench-storage.ts`, `bind-theme.ts`, `workbench-theme.js` | The stored document, the theme attribute, and the script that applies the theme before the first paint. Each part of the document is stored only by the action that changes it, because other tabs store theirs |
| `anchored-surface.ts` | What the three popovers share beyond what the browser does |
| `workbench-menu.tsx`, `waveform-select.tsx`, `parameter-help.tsx`, `output-picker.tsx` | The four controls |
| `function-generator.tsx`, `field-policy.ts` | The form and what each field says and allows |
| `signal-workbench-charts.tsx`, `chart-presentation.ts`, `formulas.ts` | The two charts and their KaTeX legends |
| `styles.css` | The tokens of both themes, and the placement of the popovers |

`ntt/` is the second page. `network.ts` reads the manifest that `experiments/bend2-ntt` generates, and `transforms.ts` guards the compiled module.

## Fonts

`src/fonts/geist-mono-latin.woff2` is the Latin subset of Geist Mono that Google Fonts serves to desktop browsers. It is licensed under the [OFL](src/fonts/OFL.txt).
