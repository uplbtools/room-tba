import { describe, expect, test } from "bun:test";
import { groupPins, zoomToSplit } from "./map-pin-groups";

const pin = (x: number, y: number, priority = 1, tone = "building") => ({
  rect: { left: x - 13, right: x + 13, top: y - 13, bottom: y + 13 },
  priority,
  tone,
});

describe("groupPins", () => {
  test("touching pins of one kind share a count", () => {
    expect(groupPins([pin(0, 0), pin(20, 0), pin(60, 0)])).toEqual(
      new Map([[0, [1]]]),
    );
  });

  test("a building speaks for the offices inside it, whatever their order", () => {
    expect(
      groupPins([
        pin(0, 0, 4, "office"),
        pin(1, 0, 1, "building"),
        pin(0, 1, 5, "organization"),
      ]),
    ).toEqual(new Map([[1, [0, 2]]]));
  });

  test("a dorm beside a class building keeps its own pin", () => {
    expect(groupPins([pin(0, 0), pin(20, 0, 1, "dorm")]).size).toBe(0);
  });

  test("a row of pins does not chain into one group", () => {
    const row = [0, 20, 40, 60].map((x) => pin(x, 0));
    expect(groupPins(row)).toEqual(
      new Map([
        [0, [1]],
        [2, [3]],
      ]),
    );
  });

  test("the chosen place stands alone", () => {
    expect(groupPins([pin(0, 0, 0), pin(2, 0)]).size).toBe(0);
  });
});

describe("zoomToSplit", () => {
  test("goes at least one step closer, and as far as it takes", () => {
    expect(
      zoomToSplit(
        [
          { x: 0, y: 0 },
          { x: 27, y: 0 },
        ],
        15,
      ),
    ).toBe(16);
    expect(
      zoomToSplit(
        [
          { x: 0, y: 0 },
          { x: 11, y: 0 },
        ],
        15,
      ),
    ).toBe(17);
  });

  test("places on one spot need a list", () => {
    expect(
      zoomToSplit(
        [
          { x: 5, y: 5 },
          { x: 5, y: 5 },
        ],
        15,
      ),
    ).toBeNull();
    expect(
      zoomToSplit(
        [
          { x: 0, y: 0 },
          { x: 20, y: 0 },
        ],
        18.5,
      ),
    ).toBeNull();
  });
});
