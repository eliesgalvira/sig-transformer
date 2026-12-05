import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { DEFAULT_SIGNAL, toSignalDraft } from "../../src/signal.js";
import {
  readWorkbench,
  saveWorkbench,
  STORAGE_KEY,
  type WorkbenchDocument,
} from "../../src/workbench-storage.js";

const defaults: WorkbenchDocument = {
  draft: toSignalDraft(DEFAULT_SIGNAL),
  committed: DEFAULT_SIGNAL,
  theme: "dark",
};

let stored: Map<string, string>;

beforeEach(() => {
  stored = new Map();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => stored.set(key, value),
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

it("reads back what it saved, in one document", () => {
  const saved: WorkbenchDocument = {
    draft: { ...defaults.draft, amplitude: "not yet a number" },
    committed: { ...DEFAULT_SIGNAL, waveform: "cos", frequency: 2 },
    theme: "cream",
  };
  saveWorkbench({ draft: saved.draft, committed: saved.committed });
  saveWorkbench({ theme: saved.theme });

  expect(readWorkbench()).toEqual(saved);
  expect([...stored.keys()]).toEqual([STORAGE_KEY]);
});

it("keeps the parts another page or tab stored", () => {
  const draft = { ...defaults.draft, amplitude: "7" };
  saveWorkbench({ draft });
  saveWorkbench({ theme: "cream" });

  expect(readWorkbench().draft).toEqual(draft);
});

it.each([
  ["nothing", undefined],
  ["malformed JSON", "{"],
  ["null", "null"],
  ["an array", "[]"],
  ["a string", '"cream"'],
  ["parts of the wrong type", '{"draft":1,"committed":null,"theme":"blue"}'],
])("falls back to the defaults on %s", (_, document) => {
  if (document !== undefined) stored.set(STORAGE_KEY, document);

  expect(readWorkbench()).toEqual(defaults);
});

it.each([
  { committed: { ...DEFAULT_SIGNAL, interval: 0 } },
  { committed: { ...DEFAULT_SIGNAL, interval: "0.01" } },
  { committed: { ...DEFAULT_SIGNAL, waveform: "toString" } },
  { committed: { ...DEFAULT_SIGNAL, end: undefined } },
  { draft: { ...defaults.draft, start: -20 } },
  { draft: { ...defaults.draft, waveform: "sawtooth" } },
])("replaces only the invalid part: %j", (invalid) => {
  stored.set(STORAGE_KEY, JSON.stringify({ theme: "cream", ...invalid }));

  expect(readWorkbench()).toEqual({ ...defaults, theme: "cream" });
});

it("starts a missing draft from the stored signal", () => {
  const committed = { ...DEFAULT_SIGNAL, amplitude: 3 };
  stored.set(STORAGE_KEY, JSON.stringify({ committed }));

  expect(readWorkbench().draft).toEqual(toSignalDraft(committed));
});

it("works without storage", () => {
  vi.stubGlobal("localStorage", {
    getItem: () => {
      throw new DOMException("blocked", "SecurityError");
    },
    setItem: () => {
      throw new DOMException("full", "QuotaExceededError");
    },
  });

  expect(readWorkbench()).toEqual(defaults);
  expect(() => {
    saveWorkbench({ theme: "cream" });
  }).not.toThrow();
});
