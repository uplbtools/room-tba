import { render, screen } from "@testing-library/svelte";
import { describe, expect, test, vi } from "vitest";
import TripSteps from "./TripSteps.svelte";
import type { Journey } from "@lib/travel-graph/journey";
import {
  expectNoHorizontalOverflow,
  mountAtWidth,
} from "@test/layout-assertions";

const journey: Journey = {
  id: "kaliwa-kanan (reverse)",
  kind: "transit",
  seconds: 1500,
  meters: 2400,
  walkMeters: 600,
  fare: { regular: 14, discounted: 12 },
  geometrySource: "walk-graph",
  legs: [
    {
      kind: "walk",
      seconds: 240,
      meters: 300,
      coordinates: [
        [121.24, 14.16],
        [121.241, 14.161],
      ],
    },
    {
      kind: "ride",
      routeId: "kaliwa-kanan",
      routeName: "Kaliwa / Kanan",
      color: "#dc2626",
      fare: { regular: 14, discounted: 12 },
      boardStopName: "Carabao Park / Landbank",
      alightStopName: "Headquarters",
      stopCount: 4,
      stopNames: [
        "Carabao Park / Landbank",
        "Makiling School",
        "St. Therese / Math Building",
        "Headquarters",
      ],
      directionLabel: "Kaliwa",
      waitSeconds: 300,
      seconds: 720,
      meters: 1500,
      coordinates: [
        [121.241, 14.161],
        [121.245, 14.165],
      ],
    },
    {
      kind: "walk",
      seconds: 300,
      meters: 300,
      coordinates: [
        [121.245, 14.165],
        [121.246, 14.166],
      ],
    },
  ],
};

describe("TripSteps", () => {
  test("reads walk, wait, ride, get off, walk, find at 320px", () => {
    mountAtWidth(320);
    const { container } = render(TripSteps, {
      props: { journey, places: ["MB 100"], roomCode: "MB 100" },
    });

    const steps = [...container.querySelectorAll("ol > li > div")].map((step) =>
      step.textContent?.replace(/\s+/g, " ").trim(),
    );
    expect(steps).toEqual([
      "Walk 4 min to Carabao Park / Landbank stop 300 m",
      "Wait at Carabao Park / Landbank About 5 min. Board the Kaliwa / Kanan (Kaliwa) jeep.",
      "Ride 3 stops About 7 min. ₱14, or ₱12 student, senior, PWD 2 stops in between Makiling SchoolSt. Therese / Math Building",
      "Get off at Headquarters",
      "Walk 5 min to MB 100 300 m",
      "Find MB 100",
    ]);
    expectNoHorizontalOverflow(container);
  });

  test("intermediate stops stay folded until asked for", () => {
    const { container } = render(TripSteps, {
      props: { journey, places: ["MB 100"], roomCode: "MB 100" },
    });
    const details = container.querySelector("details");
    expect(details?.open).toBe(false);
    expect(screen.getByText("Makiling School")).not.toBeVisible();
  });

  test("tapping a stop shows it on the map", () => {
    const onstop = vi.fn();
    render(TripSteps, { props: { journey, places: [], onstop } });

    screen
      .getByRole("button", { name: "Wait at Carabao Park / Landbank" })
      .click();
    expect(onstop).toHaveBeenLastCalledWith([121.241, 14.161]);
    screen.getByRole("button", { name: "Get off at Headquarters" }).click();
    expect(onstop).toHaveBeenLastCalledWith([121.245, 14.165]);
  });

  test("skips a zero-length walk when boarding at the start", () => {
    const { container } = render(TripSteps, {
      props: {
        places: [],
        journey: {
          ...journey,
          legs: [
            { ...journey.legs[0]!, meters: 0, seconds: 0 },
            ...journey.legs.slice(1),
          ],
        },
      },
    });
    expect(container.querySelector("ol > li")?.textContent).toContain(
      "Wait at",
    );
  });
});
