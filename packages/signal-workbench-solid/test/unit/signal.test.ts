import { describe, expect, it } from "vitest";
import {
  commitSignalDraft,
  DEFAULT_SIGNAL,
  editSignalDraft,
  toSignalDraft,
  type SignalDraft,
} from "../../src/signal.js";
import { reference } from "./reference.js";

const draft = toSignalDraft(DEFAULT_SIGNAL);

const updates: readonly Partial<SignalDraft>[] = [
  {},
  { waveform: "exp", end: "50" },
  { amplitude: "" },
  { amplitude: "  " },
  { amplitude: "abc" },
  { amplitude: "1e1" },
  { amplitude: "101" },
  { amplitude: "-100.1" },
  { start: "5", end: "1" },
  { start: "0" },
  { start: "-51" },
  { end: "0.5" },
  { end: "51" },
  { frequency: "0" },
  { frequency: "50.1" },
  { phase: "101" },
  { interval: "0" },
  { interval: "-1" },
  { interval: "0.009" },
  { interval: "0.2" },
  { interval: "0.1" },
  { interval: "" },
  { bandwidth: "0" },
  { bandwidth: "" },
  { bandwidth: "1000" },
  { start: "-50", end: "50", interval: "0.01" },
];

describe.each(updates)("a draft with %j", (update) => {
  it("is edited like the current app", () => {
    expect(editSignalDraft(draft, update)).toEqual(
      reference.editDraft(draft, update),
    );
  });

  it("is committed or refused like the current app", () => {
    const result = commitSignalDraft({ ...draft, ...update });

    expect(
      result.ok ? reference.toParams(result.signal) : result.error.message,
    ).toEqual(reference.commit({ ...draft, ...update }));
  });
});

it("names the field at fault", () => {
  expect(commitSignalDraft({ ...draft, amplitude: "abc" })).toEqual({
    ok: false,
    error: {
      field: "amplitude",
      message: "amplitude must be a finite number.",
    },
  });
});
