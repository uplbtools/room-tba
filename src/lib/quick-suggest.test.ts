import { describe, expect, test } from "bun:test";
import type { AppContextData } from "@lib/types";
import { helpWanted, hoursLine, sentWhen } from "./quick-suggest";

const week = (days: string) => [..."MTWHFSU"].map((day) => days.includes(day));

describe("hoursLine", () => {
  test("writes days and times the way places do", () => {
    expect(hoursLine(week("MTWHF"), "07:00", "18:00")).toBe(
      "Mon to Fri, 7 AM to 6 PM",
    );
    expect(hoursLine(week("MWF"), "07:30", "12:00")).toBe(
      "Mon, Wed, Fri, 7:30 AM to 12 PM",
    );
    expect(hoursLine(week("MTWHFSU"), "00:00", "23:59")).toBe(
      "Every day, 12 AM to 11:59 PM",
    );
  });

  test("needs a day and both times", () => {
    expect(hoursLine(week(""), "07:00", "18:00")).toBeNull();
    expect(hoursLine(week("M"), "07:00", "")).toBeNull();
  });
});

describe("sentWhen", () => {
  // 1 AM on Friday in Manila, still Thursday in UTC.
  const now = new Date("2026-10-08T17:00:00Z");
  test("counts days in Manila", () => {
    expect(sentWhen("2026-10-08T16:30:00Z", now)).toBe("today");
    expect(sentWhen("2026-10-08T15:30:00Z", now)).toBe("yesterday");
    expect(sentWhen("2026-10-05T04:00:00Z", now)).toBe("Monday");
    expect(sentWhen("2026-09-20T04:00:00Z", now)).toBe("Sep 20");
  });
});

test("helpWanted names one gap of each kind", () => {
  const building = (id: number, rest: object) => ({
    id,
    version: 1,
    buildingName: `Hall ${id}`,
    buildingType: "non-admin",
    imageUrl: null,
    crFacilities: [],
    lat: 14.1,
    lon: 121.2,
    ...rest,
  });
  const data = {
    loaded: true,
    places: [
      { id: 1, version: 2, name: "Peak", category: "landmark", hours: null },
      { id: 2, version: 3, name: "Canteen", category: "food", hours: null },
    ],
    buildings: [
      building(1, { imageUrl: "https://x/1.jpg", crFacilities: ["bidet"] }),
      building(2, {}),
      building(3, { imageUrl: "https://x/3.jpg" }),
    ],
  } as unknown as AppContextData;
  expect(
    helpWanted(data).map(({ target }) => [target.kind, target.name]),
  ).toEqual([
    ["hours", "Canteen"],
    ["photo", "Hall 2"],
    ["comfort", "Hall 3"],
  ]);
});
