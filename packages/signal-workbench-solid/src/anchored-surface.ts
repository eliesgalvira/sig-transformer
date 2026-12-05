import { createUniqueId } from "solid-js";

/**
 * Ties a trigger to the popover it names in `popovertarget`.
 *
 * The browser owns the open state, the top layer, Escape, dismissal by an
 * outside press and focus return. The stylesheet owns placement and collisions
 * through CSS anchor positioning. What is left is naming the anchor, and
 * closing when the keyboard moves focus out, which popovers do not do.
 */
export function createAnchoredSurface() {
  const anchorName = `--anchor-${createUniqueId()}`;
  let trigger!: HTMLElement;
  let surface!: HTMLElement;

  const closeOnLeave = ({ relatedTarget: next }: FocusEvent) => {
    if (
      next instanceof Node &&
      !trigger.contains(next) &&
      !surface.contains(next)
    ) {
      surface.hidePopover();
    }
  };

  return {
    /** Ref for the element the surface is placed against. */
    trigger: (element: HTMLElement) => {
      trigger = element;
      element.style.setProperty("anchor-name", anchorName);
      element.addEventListener("focusout", closeOnLeave);
    },
    /** Ref for the popover. */
    surface: (element: HTMLElement) => {
      surface = element;
      element.style.setProperty("position-anchor", anchorName);
      element.addEventListener("focusout", closeOnLeave);
    },
    isOpen: () => surface.matches(":popover-open"),
    show: () => {
      surface.showPopover();
    },
    hide: () => {
      surface.hidePopover();
    },
  };
}
