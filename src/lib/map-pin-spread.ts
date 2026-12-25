import type { LabelRect } from "./map-label-declutter";

export type PinSpreadInput = {
  rect: LabelRect;
  /** Lower stays at its real spot; the rest move beside it. */
  priority: number;
};

/** Space between two pins after spreading. */
const SPREAD_GAP_PX = 4;

/** Bigger stacks stay put; zooming in separates them. */
const MAX_SPREAD_GROUP = 5;

function center(rect: LabelRect) {
  return {
    x: (rect.left + rect.right) / 2,
    y: (rect.top + rect.bottom) / 2,
  };
}

/** Covers most of the anchor, not just grazing its edge. */
function stackedOn(pin: LabelRect, anchor: LabelRect): boolean {
  const a = center(anchor);
  const b = center(pin);
  const half =
    Math.min(pin.right - pin.left, anchor.right - anchor.left) / 2 || 0;
  return Math.abs(a.x - b.x) < half && Math.abs(a.y - b.y) < half;
}

/**
 * Pins on the same spot (an office that borrows its building's coordinate)
 * stack, and only the top one can be tapped. Each pin that sits on a
 * higher-priority pin joins that pin's group, and the others line up beside
 * it, alternating right and left. Pins that only touch a neighbour's edge
 * stay put, so a dense zoomed-out map doesn't chain into one long row.
 * Returns a pixel offset per input index.
 */
export function spreadOverlappingPins(
  pins: readonly PinSpreadInput[],
): Map<number, { x: number; y: number }> {
  const order = pins
    .map((pin, index) => ({ pin, index }))
    .sort(
      (a, b) =>
        a.pin.priority - b.pin.priority || a.pin.rect.left - b.pin.rect.left,
    );

  const groups: { pin: PinSpreadInput; index: number }[][] = [];
  for (const entry of order) {
    const group = groups.find(([anchor]) =>
      anchor ? stackedOn(entry.pin.rect, anchor.pin.rect) : false,
    );
    if (group) group.push(entry);
    else groups.push([entry]);
  }

  const offsets = new Map<number, { x: number; y: number }>();
  for (const group of groups) {
    if (group.length < 2 || group.length > MAX_SPREAD_GROUP) continue;
    const [first, ...rest] = group;
    if (!first) continue;
    const anchor = center(first.pin.rect);
    const step =
      Math.max(...group.map(({ pin }) => pin.rect.right - pin.rect.left)) +
      SPREAD_GAP_PX;
    rest.forEach(({ pin, index }, i) => {
      const slot = i + 1;
      const side = slot % 2 === 1 ? 1 : -1;
      const own = center(pin.rect);
      offsets.set(index, {
        x: anchor.x + side * Math.ceil(slot / 2) * step - own.x,
        y: anchor.y - own.y,
      });
    });
  }
  return offsets;
}
