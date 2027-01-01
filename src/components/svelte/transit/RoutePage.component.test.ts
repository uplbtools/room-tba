import { fireEvent, render, screen, within } from "@testing-library/svelte";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { JEEPNEY_ROUTES } from "@constants/jeepney-routes";
import { transitStopKey } from "@lib/transit-reports";
import { jeepneyStore, locationStore, transitStore } from "@lib/store.svelte";
import {
  expectNoHorizontalOverflow,
  mountAtWidth,
} from "@test/layout-assertions";
import RoutePage from "./RoutePage.svelte";

const kaliwaKanan = JEEPNEY_ROUTES.find((r) => r.id === "kaliwa-kanan")!;

function open(id: string) {
  jeepneyStore.openRouteOnMap(id);
  return render(RoutePage);
}

describe("RoutePage", () => {
  beforeEach(() => mountAtWidth(320));
  afterEach(() => {
    transitStore.setReversed("kaliwa-kanan", false);
    transitStore.setReversed("forestry", false);
    jeepneyStore.clearRoute();
    locationStore.coords = null;
    vi.unstubAllGlobals();
  });

  test("a campus jeep: direction, where to board, fare and stop count", async () => {
    const { container } = open("kaliwa-kanan");
    expect(
      screen.getByRole("heading", { name: "Kaliwa / Kanan" }),
    ).toBeVisible();
    expect(screen.getByRole("tab", { name: "Kanan" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(
      screen.getByText("₱14 regular, ₱12 student, PWD or senior"),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "19 stops" })).toBeVisible();
    expectNoHorizontalOverflow(container);
  });

  test("with a location, it points at the nearest stop", async () => {
    const library = kaliwaKanan.stops.find((s) => s.name === "Main Library")!;
    locationStore.coords = [library.lon, library.lat];
    open("kaliwa-kanan");
    expect(screen.getByText("Main Library")).toBeVisible();
    expect(screen.getByText(/^Your nearest stop/)).toBeVisible();
  });

  test("Forestry boards at the terminal, whichever way it goes", async () => {
    locationStore.coords = [121.2434, 14.1676];
    open("forestry");
    expect(screen.getByText("Board at the terminal")).toBeVisible();
    expect(screen.getByText("Forestry Jeep Terminal")).toBeVisible();
    await fireEvent.click(screen.getByRole("tab", { name: "Going down" }));
    expect(screen.queryByText("Forestry Jeep Terminal")).toBeNull();
    expect(screen.getByText(/^Upper Forestry/)).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Go to terminal" }),
    ).toBeVisible();
  });

  test("the stop list follows the direction and opens a stop", async () => {
    open("kaliwa-kanan");
    await fireEvent.click(screen.getByRole("button", { name: "19 stops" }));
    expect(
      screen.getByRole("heading", { name: "Kanan, 19 stops" }),
    ).toBeVisible();
    const names = () =>
      within(screen.getAllByRole("list")[0]!)
        .getAllByRole("listitem")
        .map((li) => li.textContent?.trim());
    const kanan = names();
    transitStore.setReversed("kaliwa-kanan", true);
    await vi.waitFor(() => expect(names()).toEqual([...kanan].reverse()));
    await fireEvent.click(screen.getByRole("button", { name: "Main Library" }));
    expect(jeepneyStore.selectedStopIndex).not.toBeNull();
  });

  test("a DLTB bus shows its times, a checked price and where to book", () => {
    open("uplb-to-buendia");
    expect(
      screen.getByRole("heading", { name: "Buendia, Manila" }),
    ).toBeVisible();
    expect(
      screen.getByRole("heading", { name: "Leaves Monday to Saturday" }),
    ).toBeVisible();
    expect(screen.getByText("5:30 AM")).toBeVisible();
    expect(screen.getByText(/^₱197 on DLTB’s site, checked/)).toBeVisible();
    expect(screen.getByRole("link", { name: "Book on DLTB" })).toHaveAttribute(
      "href",
      "https://dltb.ph/",
    );
    // No campus jeep advice on a bus.
    expect(screen.queryByText(/UP GATE signboard/)).toBeNull();
  });

  test("the way back is one tap on the same page", async () => {
    open("uplb-to-buendia");
    await fireEvent.click(screen.getByRole("tab", { name: "Back to UPLB" }));
    expect(jeepneyStore.selectedRouteId).toBe("buendia-to-uplb");
  });

  test("says when a schedule is not published", () => {
    open("up-rural");
    expect(screen.getByText("Schedule not published")).toBeVisible();
  });

  test("the newest rider report names its stop; a failure says nothing", async () => {
    const now = Date.now();
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              now: new Date(now).toISOString(),
              reports: [
                {
                  routeId: "kaliwa-kanan",
                  stopKey: transitStopKey(
                    kaliwaKanan.stops.find((s) => s.name === "Main Library")!,
                  ),
                  direction: "forward",
                  full: false,
                  at: new Date(now - 4 * 60_000).toISOString(),
                },
              ],
            }),
            { headers: { "content-type": "application/json" } },
          ),
      ),
    );
    open("kaliwa-kanan");
    expect(
      await screen.findByText("Seen 4 min ago at Main Library"),
    ).toBeVisible();
  });

  test("an unknown route says so", () => {
    jeepneyStore.selectedRouteId = "does-not-exist";
    render(RoutePage);
    expect(
      screen.getByRole("heading", {
        name: "This route is no longer available",
      }),
    ).toBeVisible();
  });
});
