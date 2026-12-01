import type { LabelRect } from "./map-label-declutter";

export type PinSpreadInput = {
  rect: LabelRect;
  /** Lower stays at its real spot; the rest move beside it. */
  priority: number;
};

/** Space between two pins after spreading. */
const SPREAD_GAP_PX = 4;

function touches(a: LabelRect, b: LabelRect): boolean {
  return (
    a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom
  );
}

/**
 * Pins on the same spot (an office that borrows its building's coordinate)
 * stack, and only the top one can be tapped. Groups pins whose boxes touch,
 * keeps the highest-priority pin of each group where it is and lines the
 * others up beside it, alternating right and left. Returns a pixel offset per
 * input index; pins that touch nothing get none.
 */
export function spreadOverlappingPins(
  pins: readonly PinSpreadInput[],
): Map<number, { x: number; y: number }> {
  const groupOf = pins.map((_, i) => i);
  const merge = (from: number, to: number) => {
    for (let k = 0; k < groupOf.length; k++) {
      if (groupOf[k] === from) groupOf[k] = to;
    }
  };
  pins.forEach((a, i) => {
    pins.forEach((b, j) => {
      if (j > i && groupOf[i] !== groupOf[j] && touches(a.rect, b.rect)) {
        merge(groupOf[j] ?? j, groupOf[i] ?? i);
      }
    });
  });

  const members = new Map<number, { pin: PinSpreadInput; index: number }[]>();
  pins.forEach((pin, index) => {
    const group = groupOf[index] ?? index;
    members.set(group, [...(members.get(group) ?? []), { pin, index }]);
  });

  const offsets = new Map<number, { x: number; y: number }>();
  for (const group of members.values()) {
    if (group.length < 2) continue;
    group.sort(
      (a, b) =>
        a.pin.priority - b.pin.priority || a.pin.rect.left - b.pin.rect.left,
    );
    const [first, ...rest] = group;
    if (!first) continue;
    const anchor = first.pin.rect;
    const ax = (anchor.left + anchor.right) / 2;
    const ay = (anchor.top + anchor.bottom) / 2;
    const step =
      Math.max(...group.map(({ pin }) => pin.rect.right - pin.rect.left)) +
      SPREAD_GAP_PX;
    rest.forEach(({ pin, index }, i) => {
      const slot = i + 1;
      const side = slot % 2 === 1 ? 1 : -1;
      const targetX = ax + side * Math.ceil(slot / 2) * step;
      offsets.set(index, {
        x: targetX - (pin.rect.left + pin.rect.right) / 2,
        y: ay - (pin.rect.top + pin.rect.bottom) / 2,
      });
    });
  }
  return offsets;
}
