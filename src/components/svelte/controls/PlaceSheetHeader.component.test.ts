import { render, screen, within } from "@testing-library/svelte";
import { createRawSnippet } from "svelte";
import { describe, expect, test, vi } from "vitest";
import PlaceSheetHeader from "@ui/controls/PlaceSheetHeader.svelte";
import { queryStore, sidePanelStore } from "@lib/store.svelte";

const actions = createRawSnippet(() => ({
  render: () =>
    `<span><button type="button">Directions</button><button type="button">Save</button></span>`,
}));

function renderHeader(props: Record<string, unknown> = {}) {
  return render(PlaceSheetHeader, {
    props: {
      title: "CHE Building",
      closeLabel: "Close building details",
      children: actions,
      ...props,
    },
  });
}

describe("PlaceSheetHeader", () => {
  test("name, one close button, then the actions", () => {
    renderHeader();

    expect(
      screen.getByRole("heading", { level: 2, name: "CHE Building" }),
    ).toBeTruthy();
    expect(
      screen.getAllByRole("button", { name: /^Close building details$/ }),
    ).toHaveLength(1);
    const header = screen.getByRole("banner");
    expect(
      within(header).getByRole("button", { name: "Directions" }),
    ).toBeTruthy();
  });

  test("one plain line says what it is, with no chips", () => {
    renderHeader({ label: "Class building", facts: "42 rooms, 3 classes now" });

    const line = screen.getByText("Class building, 42 rooms, 3 classes now");
    expect(line.closest("button, a")).toBeNull();
  });

  test("Back shows only for a place opened from a list, and names it", () => {
    renderHeader();
    expect(screen.queryByRole("button", { name: /^Back/ })).toBeNull();
    expect(sidePanelStore.back).toBeNull();

    queryStore.browseOrigin = "dorms";
    renderHeader();
    expect(sidePanelStore.back?.label).toBe("Back to Dorms");
    queryStore.browseOrigin = null;
  });

  test("renders no second line when there is nothing to say", () => {
    const { container } = renderHeader();
    expect(container.querySelector(".title p")).toBeNull();
  });

  test("the X closes the open place like the search bar's X did", async () => {
    const clearQuery = vi.spyOn(queryStore, "clearQuery");
    renderHeader();

    screen.getByRole("button", { name: "Close building details" }).click();
    expect(clearQuery).toHaveBeenCalled();
    clearQuery.mockRestore();
  });
});
