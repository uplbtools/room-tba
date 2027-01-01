import { describe, expect, test } from "bun:test";
import type { AppContextData } from "./context";
import { campusSpots, nearestSpots } from "./nearby";

const data = {
  loaded: true,
  buildings: [
    {
      buildingName: "Far Hall",
      buildingType: "non-admin",
      lat: 14.17,
      lon: 121.24,
    },
    {
      buildingName: "Near Hall",
      buildingType: "admin",
      lat: 14.1651,
      lon: 121.24,
    },
    { buildingName: "No pin", buildingType: "admin", lat: null, lon: null },
  ],
  dorms: [{ dormName: "A dorm", lat: 14.166, lon: 121.24 }],
  places: [
    { name: "Statue", category: "landmark", lat: 14.1655, lon: 121.24 },
    { name: "Canteen", category: "food", lat: 14.165, lon: 121.24 },
  ],
} as unknown as AppContextData;

describe("nearby places", () => {
  test("keeps pinned buildings, dorms and landmarks; drops food", () => {
    expect(campusSpots(data).map((spot) => spot.name)).toEqual([
      "Far Hall",
      "Near Hall",
      "A dorm",
      "Statue",
    ]);
  });

  test("closest first, up to the limit", () => {
    const near = nearestSpots(
      campusSpots(data),
      { lat: 14.165, lon: 121.24 },
      2,
    );
    expect(near.map((spot) => spot.name)).toEqual(["Near Hall", "Statue"]);
    expect(near[0].meters).toBeLessThan(near[1].meters);
  });
});
