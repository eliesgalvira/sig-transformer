import { describe, expect, it } from "vitest";
import {
  commitSignalDraft,
  DEFAULT_SIGNAL,
  editSignalDraft,
  getMaxBandwidth,
  toSignalDraft,
  type SignalDraft,
} from "../../src/signal.js";

const draft = toSignalDraft(DEFAULT_SIGNAL);

describe("a draft that is refused", () => {
  const cases: readonly [Partial<SignalDraft>, string, string][] = [
    [{ amplitude: "" }, "amplitude", "amplitude must be a finite number."],
    [{ amplitude: "  " }, "amplitude", "amplitude must be a finite number."],
    [{ amplitude: "abc" }, "amplitude", "amplitude must be a finite number."],
    [{ amplitude: "101" }, "amplitude", "amplitude must be between -100 and 100."],
    [{ amplitude: "-100.1" }, "amplitude", "amplitude must be between -100 and 100."],
    [{ start: "5", end: "1" }, "interval-range", "End must be greater than Start."],
    [{ start: "0" }, "start", "start must be between -50 and -1."],
    [{ start: "-51" }, "start", "start must be between -50 and -1."],
    [{ end: "0.5" }, "end", "end must be between 1 and 50."],
    [{ end: "51" }, "end", "end must be between 1 and 50."],
    [{ frequency: "0" }, "frequency", "frequency must be between 0.1 and 50."],
    [{ frequency: "50.1" }, "frequency", "frequency must be between 0.1 and 50."],
    [{ phase: "101" }, "phase", "phase must be between -100 and 100."],
    [{ interval: "0" }, "interval", "Interval must be greater than 0."],
    [{ interval: "-1" }, "interval", "Interval must be greater than 0."],
    [{ interval: "0.009" }, "interval", "interval must be between 0.01 and 0.1."],
    [{ interval: "0.2" }, "interval", "interval must be between 0.01 and 0.1."],
    [{ interval: "" }, "interval", "interval must be a finite number."],
    [{ bandwidth: "0" }, "bandwidth", "bandwidth must be between 0.1 and 50."],
    [{ bandwidth: "" }, "bandwidth", "bandwidth must be a finite number."],
  ];

  it.each(cases)("%j", (update, field, message) => {
    expect(commitSignalDraft({ ...draft, ...update })).toEqual({
      ok: false,
      error: { field, message },
    });
  });
});

describe("a draft that is committed", () => {
  it("parses the numbers as typed", () => {
    expect(
      commitSignalDraft({ ...draft, waveform: "exp", amplitude: "1e1", end: " 50 " }),
    ).toEqual({
      ok: true,
      signal: { ...DEFAULT_SIGNAL, waveform: "exp", amplitude: 10, end: 50 },
    });
  });

  it("accepts the longest signal the limits allow", () => {
    const longest = { ...draft, start: "-50", end: "50", interval: "0.01" };
    expect(commitSignalDraft(longest).ok).toBe(true);
  });

  it("clamps the bandwidth to what the samples can show", () => {
    const result = commitSignalDraft({ ...draft, bandwidth: "1000" });
    expect(result.ok && result.signal.bandwidth).toBe(50);
  });
});

describe("the bandwidth limit", () => {
  it("is half the sample rate, rounded down to a step", () => {
    expect(getMaxBandwidth(draft)).toBe(50);
    expect(getMaxBandwidth({ ...draft, interval: "0.1" })).toBe(5);
    expect(getMaxBandwidth({ ...draft, interval: "0.03" })).toBe(16.6);
  });

  it("does not move while the sampled range is incomplete", () => {
    expect(getMaxBandwidth({ ...draft, interval: "" })).toBe(50);
    expect(getMaxBandwidth({ ...draft, start: "-" })).toBe(50);
    expect(getMaxBandwidth({ ...draft, start: "20" })).toBe(50);
    expect(getMaxBandwidth({ ...draft, start: "30" })).toBe(50);
  });

  it("lowers a bandwidth that a wider interval no longer allows", () => {
    expect(
      editSignalDraft({ ...draft, bandwidth: "20" }, { interval: "0.1" }).bandwidth,
    ).toBe("5");
  });

  it("leaves a bandwidth alone while it is being typed", () => {
    for (const bandwidth of ["", "4.0", "4.", "abc"]) {
      expect(editSignalDraft(draft, { bandwidth }).bandwidth).toBe(bandwidth);
    }
  });
});
