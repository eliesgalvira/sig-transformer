import { createEffect, createRoot, flush } from "solid-js";
import { expect, it, vi } from "vitest";
import { DEFAULT_SIGNAL, toSignalDraft } from "../../src/signal.js";
import {
  createSignalWorkbench,
  type SignalWorkbench,
} from "../../src/signal-workbench.js";

function withWorkbench(run: (workbench: SignalWorkbench) => void): void {
  // Transitions run outside the owning scope, as they do in event handlers.
  const { workbench, dispose } = createRoot((disposeRoot) => ({
    workbench: createSignalWorkbench(),
    dispose: disposeRoot,
  }));
  try {
    run(workbench);
  } finally {
    dispose();
  }
}

it("starts with the default signal already transformed", () => {
  withWorkbench((workbench) => {
    expect(workbench.committedSignal()).toEqual(DEFAULT_SIGNAL);
    expect(workbench.draft()).toEqual(toSignalDraft(DEFAULT_SIGNAL));
    expect(workbench.outputType()).toBe("modulus");
    expect(workbench.theme()).toBe("dark");
    expect(workbench.draftError()).toBeUndefined();
    expect(workbench.input()).toHaveLength(4001);
    expect(workbench.output().at(-1)?.x).toBeCloseTo(3.98, 2);
  });
});

it("restores a stored draft, signal and theme", () => {
  const committed = { ...DEFAULT_SIGNAL, waveform: "cos" as const };
  const draft = { ...toSignalDraft(committed), amplitude: "7" };
  const { workbench, dispose } = createRoot((disposeRoot) => ({
    workbench: createSignalWorkbench({ committed, draft, theme: "cream" }),
    dispose: disposeRoot,
  }));

  expect(workbench.committedSignal()).toEqual(committed);
  expect(workbench.draft()).toEqual(draft);
  expect(workbench.theme()).toBe("cream");
  dispose();
});

it("keeps the charts on the Committed Signal while the draft is edited", () => {
  withWorkbench((workbench) => {
    const { input, output } = workbench;
    const before = [input(), output()];

    workbench.editDraft({ waveform: "cos", amplitude: "3" });
    flush();

    expect(workbench.draft().waveform).toBe("cos");
    expect(workbench.committedSignal()).toEqual(DEFAULT_SIGNAL);
    expect([input(), output()]).toEqual(before);
    expect(input()).toBe(before[0]);
  });
});

it("commits edits made in the same turn and returns to the modulus", () => {
  withWorkbench((workbench) => {
    workbench.selectOutput("real");
    workbench.editDraft({ waveform: "cos" });
    workbench.editDraft({ amplitude: " 3 ", bandwidth: "999" });
    workbench.generate();
    flush();

    expect(workbench.committedSignal()).toEqual({
      ...DEFAULT_SIGNAL,
      waveform: "cos",
      amplitude: 3,
      bandwidth: 50,
    });
    expect(workbench.draft().amplitude).toBe("3");
    expect(workbench.outputType()).toBe("modulus");
    expect(Math.max(...workbench.input().map(({ y }) => y))).toBe(3);
  });
});

it("reports an invalid draft, keeps the results, then recovers", () => {
  withWorkbench((workbench) => {
    const input = workbench.input();

    workbench.editDraft({ interval: "0.5" });
    workbench.generate();
    flush();
    expect(workbench.draftError()).toEqual({
      field: "interval",
      message: "interval must be between 0.01 and 0.1.",
    });
    expect(workbench.draft().interval).toBe("0.5");
    expect(workbench.input()).toBe(input);

    workbench.editDraft({ interval: "0.1" });
    flush();
    expect(workbench.draftError()).toBeUndefined();
    expect(workbench.input()).toBe(input);

    workbench.generate();
    flush();
    expect(workbench.input()).toHaveLength(401);
  });
});

it("recomputes only what a change affects", () => {
  withWorkbench((workbench) => {
    const input = workbench.input();
    const modulus = workbench.output();

    workbench.setTheme("cream");
    flush();
    expect(workbench.theme()).toBe("cream");
    expect(workbench.output()).toBe(modulus);

    workbench.selectOutput("imaginary");
    flush();
    expect(workbench.input()).toBe(input);
    expect(workbench.output()).not.toBe(modulus);
    expect(workbench.output().map(({ x }) => x)).toEqual(
      modulus.map(({ x }) => x),
    );
  });
});

it("settles in one synchronous flush", () => {
  const { workbench, lengths, dispose } = createRoot((disposeRoot) => {
    const created = createSignalWorkbench();
    const seen = vi.fn<(length: number) => void>();
    createEffect(
      () => created.input().length,
      (length) => {
        seen(length);
      },
    );
    return { workbench: created, lengths: seen, dispose: disposeRoot };
  });
  flush();

  workbench.editDraft({ interval: "0.1" });
  workbench.generate();
  flush();

  expect(lengths.mock.calls).toEqual([[4001], [401]]);
  dispose();
});
