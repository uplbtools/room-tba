import { fireEvent, render, screen } from "@testing-library/svelte";
import { tick } from "svelte";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { mapStore, queryStore, sidePanelStore } from "@lib/store.svelte";
import { onPhone } from "@test/layout-assertions";
import FilterResults from "./FilterResults.svelte";

const item = (id: number, label = `Place ${id}`) => ({
  id,
  label,
  meta: "Food",
  icon: "store",
  lat: 14.16,
  lon: 121.24 + id / 1000,
  open: vi.fn(),
});

/** A 390 by 844 map that puts every place at one x. */
function fakeMap(x: () => number) {
  const moved: (() => void)[] = [];
  const container = document.createElement("div");
  Object.defineProperty(container, "clientWidth", { value: 390 });
  Object.defineProperty(container, "clientHeight", { value: 844 });
  const map = {
    on: (_: string, run: () => void) => moved.push(run),
    off: () => {},
    getContainer: () => container,
    getPadding: () => ({}),
    project: () => ({ x: x(), y: 100 }),
    fitBounds: vi.fn(),
  };
  mapStore.mapInstance = map as never;
  return { map, move: () => moved.forEach((run) => run()) };
}

const food = {
  title: "Food & stores",
  noun: "food place",
  plural: "food places",
};

describe("FilterResults", () => {
  let leavePhone = () => {};

  beforeEach(() => {
    leavePhone = onPhone();
    sidePanelStore.summary = true;
    sidePanelStore.dormKind = null;
  });
  afterEach(() => {
    leavePhone();
    mapStore.mapInstance = undefined;
  });

  test("a phone shows two, then the way to all of them", async () => {
    const items = [1, 2, 3].map((id) => item(id));
    render(FilterResults, { ...food, items, total: 3 });
    expect(
      screen.getByRole("heading", { name: "3 food places" }),
    ).toBeVisible();
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    await fireEvent.click(screen.getByRole("button", { name: "View Place 1" }));
    expect(items[0]?.open).toHaveBeenCalled();
    await fireEvent.click(screen.getByRole("button", { name: "See all 3" }));
    expect(sidePanelStore.summary).toBe(false);
  });

  test("none in view: offers to show them or clear the filter", async () => {
    let x = 200;
    const { map, move } = fakeMap(() => x);
    queryStore.updateQuery({
      category: "browse",
      type: "result",
      value: "food",
    });
    render(FilterResults, { ...food, items: [item(1), item(2)], total: 2 });
    move();
    await tick();
    expect(screen.queryByText(/in this area/)).toBeNull();
    x = 5000;
    move();
    await tick();
    expect(
      screen.getByRole("heading", { name: "No food places in this area" }),
    ).toBeVisible();
    await fireEvent.click(screen.getByRole("button", { name: "Show all 2" }));
    expect(map.fitBounds).toHaveBeenCalled();
    await fireEvent.click(screen.getByRole("button", { name: "Clear filter" }));
    expect(queryStore.category).toBeNull();
  });

  test("dorms narrow down one kind at a time", async () => {
    render(FilterResults, {
      title: "Dorms",
      noun: "dorm",
      plural: "dorms",
      items: [item(1)],
      total: 2,
      dorms: true,
      dormKinds: ["up", "female"],
    });
    const women = screen.getByRole("button", { name: "Women" });
    expect(screen.queryByRole("button", { name: "Men" })).toBeNull();
    await fireEvent.click(women);
    expect(sidePanelStore.dormKind).toBe("female");
    expect(
      screen.getByRole("heading", { name: "1 women’s dorm" }),
    ).toBeVisible();
    await fireEvent.click(women);
    expect(sidePanelStore.dormKind).toBeNull();
  });
});
