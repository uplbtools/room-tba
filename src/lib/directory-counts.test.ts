import { describe, expect, test } from "bun:test";
import { directoryCounts } from "./directory-counts";

describe("directoryCounts", () => {
  test("splits places into food, landmarks and services", () => {
    const counts = directoryCounts({
      buildings: [{}, {}],
      dorms: null,
      organizations: [{ category: "student-org" }, { category: "office" }],
      places: [
        { category: "food" },
        { category: "landmark" },
        { category: "tourist-spot" },
        { category: "government" },
        { category: null },
      ],
    });
    expect(counts).toMatchObject({
      buildings: 2,
      food: 1,
      landmarks: 2,
      services: 2,
      organizations: 1,
      offices: 1,
    });
    expect(counts.dorms).toBeUndefined();
  });
});
