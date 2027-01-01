import { fireEvent, render, screen } from "@testing-library/svelte";
import { tick } from "svelte";
import { afterEach, describe, expect, test } from "vitest";
import { locationStore, mapStore } from "@lib/store.svelte";
import LocationNotice from "./LocationNotice.svelte";

describe("LocationNotice", () => {
  afterEach(() => {
    locationStore.setByHand([121.24, 14.16]);
    locationStore.coords = null;
    mapStore.mapInstance = undefined;
  });

  test("quiet until there is something to say", () => {
    render(LocationNotice);
    expect(screen.queryByRole("status")).toBeNull();
  });

  test("looking, then roughly right, then set by hand", async () => {
    render(LocationNotice);
    locationStore.isTracking = true;
    await tick();
    expect(screen.getByText("Finding your location")).toBeVisible();

    locationStore.coords = [121.24, 14.16];
    locationStore.accuracyMeters = 400;
    await tick();
    expect(screen.getByText("Your location isn’t exact")).toBeVisible();

    mapStore.mapInstance = {
      getCenter: () => ({ lng: 121.25, lat: 14.17 }),
    } as never;
    await fireEvent.click(
      screen.getByRole("button", { name: "Use map center" }),
    );
    expect(locationStore.coords).toEqual([121.25, 14.17]);
    expect(screen.queryByRole("status")).toBeNull();
  });
});
