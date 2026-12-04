import { expect, it } from "vitest";
import manifest from "../../../../experiments/bend2-ntt/ntt8-mod17.manifest.json";

it("renders each compiled transform and the proof in the pilot", async () => {
  const frame = document.createElement("iframe");
  frame.src = "/ntt/";
  document.body.append(frame);
  try {
    const doc = () => frame.contentDocument;
    await expect.poll(() => doc()?.querySelector("select")).toBeTruthy();
    const select = doc()?.querySelector("select");
    if (!select) throw new Error("Missing example selector");
    for (const [index, example] of manifest.examples.entries()) {
      select.selectedIndex = index;
      select.dispatchEvent(new Event("change", { bubbles: true }));
      await expect.poll(() => Array.from(doc()?.querySelectorAll("dd") ?? [], node => node.textContent))
        .toEqual([example.input, example.direct_dft, example.radix2_ntt].map(values => values.join(", ")));
    }
    expect(doc()?.querySelector("li li")?.textContent).toContain(manifest.proof_tree.induction.children[0].claim);
  } finally {
    frame.remove();
  }
});
