import { describe, expect, test } from "bun:test";
import { campusMap } from "../campus.config";
import {
  CAMPUS_CORE_BOUNDS,
  CAMPUS_DEFAULT_CAMERA,
  CAMPUS_MAX_BOUNDS,
  MAP_REGION_MAX_BOUNDS,
  padBounds,
} from "./map-terrain";

type Bounds = [[number, number], [number, number]];

function contains(
  [[west, south], [east, north]]: Bounds,
  [lng, lat]: [number, number],
) {
  return lng >= west && lng <= east && lat >= south && lat <= north;
}

describe("map bounds", () => {
  test("the map can reach the whole campus and its default camera", () => {
    for (const corner of CAMPUS_MAX_BOUNDS) {
      expect(contains(MAP_REGION_MAX_BOUNDS, corner)).toBe(true);
    }
    expect(contains(MAP_REGION_MAX_BOUNDS, CAMPUS_DEFAULT_CAMERA.center)).toBe(
      true,
    );
  });

  test("the core area sits inside campus", () => {
    for (const corner of CAMPUS_CORE_BOUNDS) {
      expect(contains(CAMPUS_MAX_BOUNDS, corner)).toBe(true);
    }
  });

  test("optional boxes from the config win over the defaults", () => {
    expect(MAP_REGION_MAX_BOUNDS).toEqual(
      campusMap.regionBounds ?? padBounds(CAMPUS_MAX_BOUNDS, 1),
    );
    expect(CAMPUS_CORE_BOUNDS).toEqual(
      campusMap.coreBounds ?? CAMPUS_MAX_BOUNDS,
    );
  });

  test("padBounds grows every side", () => {
    expect(
      padBounds(
        [
          [10, 20],
          [11, 21],
        ],
        1,
      ),
    ).toEqual([
      [9, 19],
      [12, 22],
    ]);
  });
});
