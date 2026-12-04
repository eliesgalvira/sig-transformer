# @sig-transformer/signal-workbench-solid

The Signal Workbench in Solid 2: a synchronous reactive graph from Signal Draft
to Committed Signal to transform, and the two charts with KaTeX legends. The
Next app in the repository root remains the visual and numerical reference until
a Solid app replaces it.

```tsx
const workbench = createSignalWorkbench();

<SignalWorkbenchCharts workbench={workbench} />;

workbench.editDraft({ waveform: "cos", frequency: "2" });
workbench.generate();
```

- `generate()` either commits the draft or sets `draftError` and keeps the
  current charts. Call it from event handlers.
- Nothing is persisted. The consuming app owns storage.
- The stylesheet expects Tailwind 4:

  ```css
  @import "tailwindcss";
  @import "@sig-transformer/signal-workbench-solid/styles.css";
  ```

- `test/unit/reference.ts` compares this package with the Next app. Delete it,
  and the assertions that use it, together with that app.

Build `@sig-transformer/solid-lightweight-charts` first, or run
`pnpm check:packages` from the repository root, which does both in order.
