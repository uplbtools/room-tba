import { fireEvent, render, screen, within } from "@testing-library/svelte";
import { beforeEach, describe, expect, test, vi } from "vitest";
import {
  editorChromeStore,
  jeepneyStore,
  mapToolsStore,
  mapViewStore,
  measureRouteStore,
  modalStore,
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

  test("a tool hands the map back for the next tap, and can be turned off", async () => {
    const tools = await open("tools", "Map tools");
    await fireEvent.click(
      tools.getByRole("button", { name: "Open Walking time" }),
    );
    expect(travelTimeStore.active).toBe(true);
    expect(mapToolsStore.open).toBe(false);
    mapToolsStore.show("tools");
    await fireEvent.click(
      await screen.findByRole("button", { name: "Turn off Walking time" }),
    );
    expect(travelTimeStore.active).toBe(false);
  });

  test("measuring keeps walking time once it has a start point", async () => {
    travelTimeStore.enable();
    travelTimeStore.setOrigin(14.165, 121.242);
    const tools = await open("tools", "Map tools");
    await fireEvent.click(
      tools.getByRole("button", { name: "Open Measure a route" }),
    );
    expect(measureRouteStore.active).toBe(true);
    expect(travelTimeStore.active).toBe(true);
    expect(toastStore.message).toBeNull();
  });

  test("measuring turns off a walking time still waiting for its start point", async () => {
    travelTimeStore.enable();
    const tools = await open("tools", "Map tools");
    await fireEvent.click(
      tools.getByRole("button", { name: "Open Measure a route" }),
    );
    expect(travelTimeStore.active).toBe(false);
    expect(toastStore.message).toBe("Walking time turned off while measuring");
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
    expect(editorChromeStore.additionModalOpen).toBe(true);
    editorChromeStore.closeAdditionModal();

    mapToolsStore.show("more");
    await fireEvent.click(
      await screen.findByRole("button", { name: "Emergency hotlines" }),
    );
    expect(modalStore.open).toBe(true);
    modalStore.closeModal();
    leavePhone();
  });
});
