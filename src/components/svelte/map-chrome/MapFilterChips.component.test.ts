import { fireEvent, render, screen, within } from "@testing-library/svelte";
import { tick } from "svelte";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { APP_MAP_OVERLAYS } from "@lib/map-overlay-sources.svelte";
import { mapOverlays } from "@lib/stores/map-overlays.svelte";
import {
  jeepneyStore,
  mapToolsStore,
  mapViewStore,
  measureRouteStore,
  queryStore,
  sidebarStore,
  sidePanelStore,
} from "@lib/store.svelte";
import { mountAtWidth } from "@test/layout-assertions";
import MapFilterChips from "./MapFilterChips.svelte";

vi.mock("@lib/context", () => ({
  getAppData: () => () => ({
    buildings: [],
    dorms: [
      { isUpManaged: true, gender: "female" },
      { isUpManaged: false, gender: "coed" },
    ],
    organizations: [],
    places: [],
    loaded: true,
  }),
}));

const names = () =>
  within(screen.getByRole("toolbar", { name: "Map pin filters" }))
    .getAllByRole("button")
    .map((button) => button.textContent?.trim());

describe("MapFilterChips", () => {
  beforeEach(() => {
    mountAtWidth(390);
    mapOverlays.resetForTests();
    for (const overlay of APP_MAP_OVERLAYS) mapOverlays.register(overlay);
    jeepneyStore.disableLayer();
    measureRouteStore.disable();
    mapViewStore.highlightMyBuildings = false;
    mapToolsStore.close();
    queryStore.clearQuery();
    sidePanelStore.closePanel();
    sidePanelStore.setMobileSheetSnap("closed");
    sidebarStore.changeOpened("map");
  });

  test("leads with the useful filters; the rest sit behind More", async () => {
    render(MapFilterChips);
    expect(names()).toEqual([
      "Explore",
      "Class buildings",
      "Dorms",
      "Food & stores",
      "Jeep & bus",
      "More",
    ]);
    const more = screen.getByRole("button", { name: "More" });
    await fireEvent.click(more);
    expect(mapToolsStore.page).toBe("more");
    expect(more).toHaveAttribute("aria-expanded", "true");
  });

  test("a filter that is on shows its count and one way out", async () => {
    render(MapFilterChips);
    await fireEvent.click(screen.getByRole("button", { name: "Dorms" }));
    expect(queryStore.queryValue).toBe("dorms");
    expect(queryStore.inputValue).toBe("");
    expect(sidePanelStore.summary).toBe(true);
    expect(names()).toEqual(["Dorms, 2", "Clear"]);
    sidePanelStore.dormKind = "female";
    await tick();
    expect(names()).toEqual(["Dorms, 1 of 2", "Clear"]);
    await fireEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(queryStore.category).toBeNull();
    expect(names()).toHaveLength(6);
  });

  test("layers left on take the row; two are counted together", async () => {
    render(MapFilterChips);
    jeepneyStore.enableLayer();
    await tick();
    expect(names()).toEqual(["Jeep routes", "Clear"]);
    mapViewStore.highlightMyBuildings = true;
    await tick();
    expect(names()).toEqual(["2 layers on", "Clear all"]);
    await fireEvent.click(screen.getByRole("button", { name: "2 layers on" }));
    expect(mapToolsStore.page).toBe("layers");
    await fireEvent.click(screen.getByRole("button", { name: "Clear all" }));
    expect(jeepneyStore.layerActive).toBe(false);
    expect(mapViewStore.highlightMyBuildings).toBe(false);
  });

  test("a tool under a sheet keeps its own chip beside a layer", async () => {
    render(MapFilterChips);
    measureRouteStore.enable();
    await tick();
    expect(names()).toHaveLength(6);
    sidePanelStore.setMobileSheetSnap("peek");
    mapViewStore.highlightMyBuildings = true;
    await tick();
    expect(names()).toEqual(["Measure route", "My classes", "Clear all"]);
  });

  test("offers a way back once the chips are scrolled, with faded edges", async () => {
    const { container } = render(MapFilterChips);
    const scroller = container.querySelector(
      ".map-filter-chips__scroll",
    ) as HTMLDivElement;
    // jsdom has no layout: fake an overflowing row scrolled to the middle.
    Object.defineProperty(scroller, "scrollWidth", { value: 900 });
    Object.defineProperty(scroller, "clientWidth", { value: 300 });
    scroller.scrollLeft = 200;
    const scrollTo = vi.fn();
    scroller.scrollTo = scrollTo as unknown as typeof scroller.scrollTo;
    await fireEvent.scroll(scroller);

    const back = await screen.findByRole("button", {
      name: "Show previous filters",
    });
    expect(
      screen.getByRole("button", { name: "Show more filters" }),
    ).toBeVisible();
    expect(scroller.classList).toContain(
      "map-filter-chips__scroll--fade-start",
    );
    expect(scroller.classList).toContain("map-filter-chips__scroll--fade-end");

    // Pages by whole chips; with no layout every chip sits at 0, so "back"
    // lands on the start of the row.
    await fireEvent.click(back);
    expect(scrollTo.mock.calls[0]?.[0]).toMatchObject({ left: 0 });
  });
});
