import { fireEvent, render, screen } from "@testing-library/svelte";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { jeepneyStore, locationStore } from "@lib/store.svelte";
import RouteList from "./RouteList.svelte";

vi.mock("@lib/context", () => ({
  getAppData: () => () => ({
    buildings: [
      { id: 1, buildingName: "Main Library", lat: 14.1651, lon: 121.2389 },
    ],
  }),
}));

describe("RouteList", () => {
  beforeEach(() => {
    jeepneyStore.clearRoute();
    jeepneyStore.listTab = "near";
    locationStore.coords = null;
  });
  afterEach(() => {
    jeepneyStore.disableLayer();
  });

  test("without a location, a building can stand in for it", async () => {
    render(RouteList);
    expect(
      screen.getByRole("button", { name: "Turn on location" }),
    ).toBeVisible();
    await fireEvent.click(
      screen.getByRole("button", { name: "Choose a building" }),
    );
    await fireEvent.click(screen.getByRole("button", { name: "Main Library" }));
    expect(screen.getByText(/From Main Library/)).toBeVisible();
    expect(
      screen.getByRole("button", { name: "View Kaliwa / Kanan" }),
    ).toBeVisible();
    expect(jeepneyStore.nearStops.length).toBeGreaterThan(0);
  });

  test("Forestry is listed at its terminal, not a full jeep's next stop", () => {
    locationStore.coords = [121.2358, 14.1548];
    render(RouteList);
    expect(screen.getByText(/^Forestry Jeep Terminal/)).toBeVisible();
  });

  test("campus and out-of-town routes each have their own tab", async () => {
    render(RouteList);
    await fireEvent.click(screen.getByRole("tab", { name: "On campus" }));
    expect(screen.getByText("Olivarez, Main Library, dorms")).toBeVisible();
    await fireEvent.click(screen.getByRole("tab", { name: "Out of town" }));
    await fireEvent.click(
      screen.getByRole("button", { name: /^View Buendia, Manila, DLTB/ }),
    );
    expect(jeepneyStore.selectedRouteId).toBe("uplb-to-buendia");
  });
});
