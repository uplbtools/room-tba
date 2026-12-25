import { describe, expect, test } from "bun:test";
import { spreadOverlappingPins } from "./map-pin-spread";

const pin = (left: number, top: number, priority = 1, size = 28) => ({
  rect: { left, top, right: left + size, bottom: top + size },
  priority,
});

describe("spreadOverlappingPins", () => {
  test("leaves pins that touch nothing alone", () => {
    expect(spreadOverlappingPins([pin(0, 0), pin(100, 0)]).size).toBe(0);
  });

  test("keeps the building in place and moves stacked offices beside it", () => {
    const offsets = spreadOverlappingPins([
      pin(100, 100, 4),
      pin(100, 100, 1),
      pin(100, 100, 4),
    ]);
    expect(offsets.has(1)).toBe(false);
    expect(offsets.get(0)).toEqual({ x: 32, y: 0 });
    expect(offsets.get(2)).toEqual({ x: -32, y: 0 });
  });

  test("lines up a partly overlapping pin on the anchor's row", () => {
    const offsets = spreadOverlappingPins([pin(100, 100, 1), pin(110, 106, 4)]);
    expect(offsets.get(1)).toEqual({ x: 22, y: -6 });
  });

  test("leaves a zoomed-out row of edge-touching pins where they are", () => {
    const row = Array.from({ length: 12 }, (_, i) => pin(i * 20, i * 3));
    expect(spreadOverlappingPins(row).size).toBe(0);
  });

  test("leaves a stack too big to fit beside its anchor alone", () => {
    const stack = Array.from({ length: 8 }, () => pin(100, 100));
    expect(spreadOverlappingPins(stack).size).toBe(0);
  });
});
