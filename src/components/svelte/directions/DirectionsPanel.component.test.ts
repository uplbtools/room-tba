import { tick } from "svelte";
import { fireEvent, render, screen } from "@testing-library/svelte";
import { beforeEach, describe, expect, test, vi } from "vitest";

// The map picker names the nearest place from the campus data.
vi.mock("@lib/context", () => ({
  getAppData: () => () => ({ loaded: false }),
}));
import { directionsStore, locationStore } from "@lib/store.svelte";
import {
  expectNoHorizontalOverflow,
  mountAtWidth,
} from "@test/layout-assertions";
import type { Journey } from "@lib/travel-graph/journey";
import DirectionsPanel from "./DirectionsPanel.svelte";

const walkJourney: Journey = {
  id: "walk",
  kind: "walk",
  seconds: 12 * 60,
  meters: 910,
  walkMeters: 910,
  legs: [
    {
      kind: "walk",
      seconds: 12 * 60,
      meters: 910,
      coordinates: [
        [121.24, 14.16],
        [121.241, 14.161],
      ],
    },
  ],
  fare: null,
  geometrySource: "walk-graph",
};

function seedReadyDirections() {
  directionsStore.close();
  directionsStore.phase = "ready";
  directionsStore.origin = {
    lat: 14.16,
    lng: 121.24,
    label: "Your location",
  };
  directionsStore.destination = {
    lat: 14.161,
    lng: 121.241,
    label: "CDC Building",
  };
  directionsStore.journeys = [walkJourney];
  directionsStore.selectedId = walkJourney.id;
  directionsStore.navigating = false;
}

describe("DirectionsPanel", () => {
  beforeEach(() => {
    directionsStore.close();
    locationStore.failure = null;
  });

  function seedWaitingForLocation() {
    directionsStore.phase = "planning";
    directionsStore.origin = null;
    directionsStore.destination = {
      lat: 14.161,
      lng: 121.241,
      label: "CDC Building",
    };
  }

  test("offers a start point while waiting on location", async () => {
    seedWaitingForLocation();
    locationStore.failure = null;
    locationStore.isTracking = true;
    render(DirectionsPanel);

    expect(screen.getByText(/Waiting for your location/)).toBeInTheDocument();
    await fireEvent.click(
      screen.getByRole("button", { name: "Pick on the map" }),
    );
    expect(directionsStore.picking).toBe("origin");
    expect(directionsStore.pickingOnMap).toBe(true);
  });

  test("stops waiting and says why when location fails", () => {
    seedWaitingForLocation();
    locationStore.failure =
      "Location access denied. Please enable it in your settings.";
    render(DirectionsPanel);

    expect(screen.queryByText(/Waiting for your location/)).toBeNull();
    expect(screen.getByText(/Location access denied/)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Choose starting point" }),
    ).toBeVisible();
  });

  test("drops a GPS route when the location fix goes away", async () => {
    seedReadyDirections();
    locationStore.coords = [121.2435, 14.1647];
    render(DirectionsPanel);
    await tick();

    locationStore.coords = null;
    locationStore.failure = "You appear to be outside the UPLB campus.";
    await tick();

    expect(directionsStore.origin).toBeNull();
    expect(directionsStore.journeys).toEqual([]);
    expect(screen.getByText(/outside the UPLB campus/)).toBeInTheDocument();
    locationStore.coords = null;
  });

  test.each([320, 768])(
    "the trip and its actions fit without horizontal overflow at %ipx",
    (width) => {
      mountAtWidth(width);
      seedReadyDirections();
      const { container } = render(DirectionsPanel);

      expect(
        screen.getByRole("heading", { name: "12 min walk" }),
      ).toBeVisible();
      expect(screen.getByRole("button", { name: "Start" })).toBeVisible();
      expect(screen.getByRole("button", { name: "Add stop" })).toBeVisible();
      expectNoHorizontalOverflow(container as HTMLElement);
    },
  );

  test("Add stop arms the field on the card above", async () => {
    seedReadyDirections();
    render(DirectionsPanel);
    await fireEvent.click(screen.getByRole("button", { name: "Add stop" }));
    expect(directionsStore.addingStop).toBe(true);
  });

  test("the other ways are one tap away", async () => {
    seedReadyDirections();
    const jeep: Journey = {
      ...walkJourney,
      id: "forestry",
      kind: "transit",
      seconds: 9 * 60,
      meters: 2000,
    };
    directionsStore.journeys = [jeep, walkJourney];
    directionsStore.selectedId = jeep.id;
    render(DirectionsPanel);

    expect(
      screen.getByRole("heading", { name: "About 9 min by jeep" }),
    ).toBeVisible();
    expect(screen.getByText(/^2.0 km, arrives about/)).toBeVisible();
    await fireEvent.click(
      screen.getByRole("button", {
        name: "See the way that takes 12 min walk",
      }),
    );
    expect(directionsStore.selectedId).toBe("walk");
    expect(screen.getByRole("heading", { name: "12 min walk" })).toBeVisible();
  });
});
