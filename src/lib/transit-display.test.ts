import { describe, expect, test } from "bun:test";
import { JEEPNEY_ROUTES } from "@constants/jeepney-routes";
import {
  nearestStopIndex,
  outOfTown,
  routeDisplay,
  terminalIndex,
} from "./transit-display";
import { orientRoute } from "./transit-direction";

const byId = (id: string) => JEEPNEY_ROUTES.find((r) => r.id === id)!;

describe("transit display", () => {
  test("Forestry boards at a different terminal each way", () => {
    const forestry = byId("forestry");
    const down = orientRoute(forestry, true);
    expect(forestry.stops[terminalIndex(forestry, false)]!.name).toBe(
      "Forestry Jeep Terminal",
    );
    expect(down.stops[terminalIndex(down, true)]!.name).toBe(
      "Upper Forestry Jeep Terminal",
    );
    expect(terminalIndex(byId("kaliwa-kanan"), false)).toBe(-1);
  });

  test("the nearest stop on a loop is never its closing copy", () => {
    const loop = byId("kaliwa-kanan");
    const end = loop.stops.at(-1)!;
    expect(nearestStopIndex(loop, [end.lon, end.lat])).toBe(0);
  });

  test("a route nobody described keeps its own name and color", () => {
    expect(
      routeDisplay({ id: "new", name: "New route", color: "#123456" }),
    ).toMatchObject({ title: "New route", line: "solid" });
  });

  test("a bus and the bus back share one entry", () => {
    expect(outOfTown("upd-to-uplb")).toBe(outOfTown("uplb-to-upd"));
  });
});
