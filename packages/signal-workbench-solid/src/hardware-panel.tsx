import type { JSX } from "@solidjs/web";
import { For, Repeat } from "solid-js";

function Channel(props: {
  readonly name: string;
  readonly impedance: string;
  readonly lit: boolean;
}): JSX.Element {
  return (
    <div
      class={["wb-channel flex flex-col items-center gap-0.5", { "is-lit": props.lit }]}
    >
      <div class="wb-channel-name mb-0.5 rounded-[2px] border px-1.5 text-[8px] font-bold">
        {props.name}
      </div>
      <div class="wb-jack flex size-10 items-center justify-center rounded-full border-[3px]">
        <div class="wb-jack-core relative flex size-[22px] items-center justify-center rounded-full border">
          <div class="wb-jack-pin size-1.5 rounded-full" />
          <div class="wb-jack-lug absolute -top-0.5 left-1/2 h-1.5 w-1 -translate-x-1/2 rounded-[1px]" />
          <div class="wb-jack-lug absolute -bottom-0.5 left-1/2 h-1.5 w-1 -translate-x-1/2 rounded-[1px]" />
        </div>
      </div>
      <div class="wb-text-soft mt-1 text-[7px]">{props.impedance}</div>
    </div>
  );
}

/** Decoration in the style of a bench generator. Nothing here is a control. */
export function HardwarePanel(): JSX.Element {
  return (
    <div
      aria-hidden="true"
      class="wb-panel-strong relative my-auto flex items-end justify-between overflow-hidden rounded-[10px] border p-2 pl-3 font-mono shadow-[inset_0_4px_10px_rgba(0,0,0,0.14)] select-none"
    >
      <div class="absolute top-2 right-2 flex gap-1 opacity-20">
        <Repeat count={4}>
          {() => <div class="h-6 w-1 rounded-full bg-(--wb-input-border)" />}
        </Repeat>
      </div>
      <div class="mb-1 grid grid-cols-2 gap-2">
        <For each={["Mod", "Sweep", "Burst", "Utility"]}>
          {(label) => (
            <div class="wb-text-muted flex h-5 w-12 items-center justify-center rounded-[6px] border border-(--wb-border-soft) bg-(--wb-panel-soft) text-[8px] font-bold tracking-tighter shadow-sm">
              {label}
            </div>
          )}
        </For>
      </div>
      <div class="relative flex gap-5 pr-2">
        <Channel name="CH 1" impedance="50Ω" lit />
        <Channel name="CH 2" impedance="HighZ" lit={false} />
      </div>
    </div>
  );
}
