import { fireEvent, render, screen, within } from "@testing-library/svelte";
import { tick } from "svelte";
import { beforeEach, describe, expect, test, vi } from "vitest";
import {
  editorChromeStore,
  jeepneyStore,
  mapToolsStore,
  mapViewStore,
  measureRouteStore,
  plannerStore,
  queryStore,
  sidebarStore,
  termStore,
  toastStore,
  trailStore,
  travelTimeStore,
} from "@lib/store.svelte";
import { onlineStatus } from "@lib/stores/online-status.svelte";
import type { MapPanelPage } from "@lib/stores/map-stores.svelte";
import { mountAtWidth, onPhone } from "@test/layout-assertions";
import MapToolsFlyout from "./MapToolsFlyout.svelte";

// More counts the campus lists from the app root's context.
vi.mock("@lib/context", () => ({
  getAppData: () => () => ({
    buildings: [{}, {}],
    dorms: [{}],
    organizations: [],
    places: [{ category: "food" }, { category: "service" }],
    loaded: true,
  }),
}));

async function open(page: MapPanelPage, name: string) {
  render(MapToolsFlyout);
  mapToolsStore.show(page);
  return within(await screen.findByRole("dialog", { name }));
}

function planAClass() {
  termStore.activeTermId = 1252;
  plannerStore.addOffering([
    {
      id: 1,
      courseCode: "CMSC 128",
      section: "AB",
      type: "LEC",
      schedule: ["MW 07:00AM-08:00AM"],
      roomCode: "ICS MH",
      directions: null,
      courseTitle: "Software Engineering",
      roomId: 1,
      termId: 1252,
    },
  ]);
}

describe("MapToolsFlyout", () => {
  beforeEach(() => {
    localStorage.clear();
    mountAtWidth(390);
    mapToolsStore.close();
    travelTimeStore.disable();
    measureRouteStore.disable();
    jeepneyStore.disableLayer();
    trailStore.disable();
    toastStore.clear();
    plannerStore.plans = [];
    plannerStore.activePlanIdByTerm = {};
    mapViewStore.highlightMyBuildings = false;
    mapViewStore.cameraDebug = false;
  });

  test("the button opens and closes Layers, and shows when one is on", async () => {
    render(MapToolsFlyout);
    const button = screen.getByRole("button", { name: "Layers" });
    await fireEvent.click(button);
    expect(button).toHaveAttribute("aria-expanded", "true");
    expect(button).not.toHaveClass("on");
    await fireEvent.click(
      screen.getByRole("switch", { name: "Makiling Trail" }),
    );
    expect(button).toHaveClass("on");
    await fireEvent.click(button);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  test("Escape closes the panel and returns to what opened it", async () => {
    render(MapToolsFlyout);
    const button = screen.getByRole("button", { name: "Layers" });
    button.focus();
    await fireEvent.click(button);
    await fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(button).toHaveFocus();
  });

  test("map style is one choice; satellite says why it is off", async () => {
    onlineStatus.online = false;
    const layers = await open("layers", "Layers");
    const style = within(layers.getByRole("radiogroup", { name: "Map style" }));
    expect(style.getByRole("radio", { name: "Default, on" })).toBeChecked();
    expect(style.getByRole("radio", { name: "Satellite" })).toBeDisabled();
    expect(
      layers.getByText("You’re offline. Satellite needs internet."),
    ).toBeVisible();
    onlineStatus.online = true;
  });

  test("jeep routes turn on without closing Layers", async () => {
    const layers = await open("layers", "Layers");
    await fireEvent.click(
      layers.getByRole("switch", { name: "Jeep & bus routes" }),
    );
    expect(jeepneyStore.layerActive).toBe(true);
    expect(mapToolsStore.open).toBe(true);
  });

  test("My classes without a plan leads to the Planner", async () => {
    const layers = await open("layers", "Layers");
    await fireEvent.click(layers.getByRole("switch", { name: "My classes" }));
    expect(mapViewStore.highlightMyBuildings).toBe(false);
    await fireEvent.click(
      screen.getByRole("button", { name: "Open the Planner" }),
    );
    expect(sidebarStore.panelOpen).toBe("planner");
    sidebarStore.changeOpened("map");
  });

  test("My classes with a plan highlights them", async () => {
    planAClass();
    const layers = await open("layers", "Layers");
    const toggle = layers.getByRole("switch", { name: "My classes" });
    expect(toggle).toHaveAttribute("aria-checked", "false");
    await fireEvent.click(toggle);
    expect(mapViewStore.highlightMyBuildings).toBe(true);
    expect(toggle).toHaveAttribute("aria-checked", "true");
  });

  test("Layers leads to the map tools and the pin key", async () => {
    const layers = await open("layers", "Layers");
    await fireEvent.click(layers.getByRole("button", { name: "Pin key" }));
    expect(
      screen.getByRole("dialog", { name: "What pins mean" }),
    ).toHaveTextContent("Other places. Zoom in to see them.");
    mapToolsStore.show("layers");
    await fireEvent.click(
      await screen.findByRole("button", { name: "Map tools" }),
    );
    await fireEvent.click(
      screen.getByRole("button", { name: "Open Turn and tilt" }),
    );
    expect(screen.getByRole("dialog", { name: "Turn and tilt" })).toBeVisible();
  });

  test("walking time asks where to start, then says what is in reach", async () => {
    const tools = await open("tools", "Map tools");
    await fireEvent.click(
      tools.getByRole("button", { name: "Open Walking time" }),
    );
    expect(
      screen.getByRole("heading", { name: "Where are you starting from?" }),
    ).toBeVisible();
    travelTimeStore.setOrigin(14.165, 121.242, "Main Library");
    travelTimeStore.status = "ready";
    travelTimeStore.reached = [
      { kind: "building", name: "Near", lat: 0, lng: 0, minutes: 4 },
      { kind: "dorm", name: "Far", lat: 0, lng: 0, minutes: 9 },
    ];
    expect(
      await screen.findByText("1 building and 1 dorm in reach"),
    ).toBeVisible();
    await fireEvent.click(screen.getByRole("tab", { name: "5 min" }));
    expect(screen.getByText("1 building in reach")).toBeVisible();
    await fireEvent.click(
      screen.getByRole("button", { name: "Change the starting point" }),
    );
    expect(travelTimeStore.choosing).toBe(true);
  });

  test("closing a tool ends it; going on to Layers keeps it", async () => {
    render(MapToolsFlyout);
    travelTimeStore.enable();
    mapToolsStore.show("walking");
    await tick();
    mapToolsStore.show("layers");
    await tick();
    mapToolsStore.close();
    await tick();
    expect(travelTimeStore.active).toBe(true);
    mapToolsStore.show("walking");
    await tick();
    await fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(travelTimeStore.active).toBe(false);
  });

  test("a link to a place that is gone offers two ways on", async () => {
    const missing = await open("missing", "We can’t find this place");
    await fireEvent.click(missing.getByRole("button", { name: "Explore" }));
    expect(queryStore.queryValue).toBe("explore");
    queryStore.clearQuery();
  });

  test("a place off the campus paths says so", async () => {
    render(MapToolsFlyout);
    travelTimeStore.enable();
    travelTimeStore.setOrigin(14.3, 121.3);
    travelTimeStore.status = "outside";
    mapToolsStore.show("walking");
    await fireEvent.click(
      await screen.findByRole("button", { name: "Back to campus" }),
    );
    expect(travelTimeStore.choosing).toBe(true);
  });

  const leg = (minutes: number) => ({ seconds: minutes * 60, meters: 500 });

  test("measuring adds up the legs and names the one a car can't do", async () => {
    render(MapToolsFlyout);
    measureRouteStore.enable();
    mapToolsStore.show("measure");
    for (const name of ["A", "B", "C"]) {
      measureRouteStore.addWaypoint(14.16, 121.24, name);
    }
    measureRouteStore.setResults({
      walk: [leg(7), leg(9)],
      cycle: [leg(2), leg(3)],
      drive: [leg(1), null],
    });
    expect(
      await screen.findByRole("heading", { name: "1.0 km, 3 points" }),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: /16 min\s*Walk/ }),
    ).toHaveAttribute("aria-pressed", "true");
    await fireEvent.click(
      screen.getByRole("button", { name: /No route\s*Car/ }),
    );
    expect(screen.getByText("Cars can’t get from point 2 to 3")).toBeVisible();
    await fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(measureRouteStore.waypoints).toHaveLength(2);
  });

  test("a point can be moved by the next tap, or removed", async () => {
    render(MapToolsFlyout);
    measureRouteStore.enable();
    mapToolsStore.show("measure");
    measureRouteStore.addWaypoint(1, 1, "A");
    measureRouteStore.addWaypoint(2, 2, "B");
    measureRouteStore.select(0);
    await fireEvent.click(await screen.findByRole("button", { name: "Move" }));
    expect(screen.getByText("Tap the map where it should go")).toBeVisible();
    measureRouteStore.addWaypoint(3, 3, "C");
    expect(measureRouteStore.waypoints.map((p) => p.label)).toEqual(["C", "B"]);
    await fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    expect(measureRouteStore.waypoints.map((p) => p.label)).toEqual(["B"]);
  });

  test("More lists every category with counts, help and hotlines", async () => {
    const leavePhone = onPhone();
    const more = await open("more", "Show on the map");
    expect(
      more.getByRole("button", { name: /Food & stores\s*1/ }),
    ).toBeVisible();
    expect(more.getByRole("button", { name: /Services\s*1/ })).toBeVisible();
    await fireEvent.click(more.getByRole("button", { name: "Divisions" }));
    expect(queryStore.queryValue).toBe("divisions");
    expect(mapToolsStore.open).toBe(false);
    queryStore.clearQuery();

    mapToolsStore.show("more");
    await fireEvent.click(
      await screen.findByRole("button", { name: "Help improve the map" }),
    );
    await fireEvent.click(screen.getByRole("button", { name: "Add your org" }));
    expect(editorChromeStore.additionKind).toBe("create_organization");
    expect(mapToolsStore.open).toBe(false);
    editorChromeStore.closeAdditionModal();

    mapToolsStore.show("more");
    await fireEvent.click(
      await screen.findByRole("button", { name: "Emergency hotlines" }),
    );
    expect(
      screen.getByRole("dialog", { name: "Emergency hotlines" }),
    ).toBeVisible();
    await fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(mapToolsStore.page).toBe("more");
    leavePhone();
  });
});
