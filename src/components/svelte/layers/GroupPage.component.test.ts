import { fireEvent, render, screen } from "@testing-library/svelte";
import { expect, test, vi } from "vitest";
import { mapToolsStore } from "@lib/store.svelte";
import GroupPage from "./GroupPage.svelte";

test("lists every place on the spot; View closes the list and opens one", async () => {
  const open = vi.fn();
  mapToolsStore.group = {
    places: ["Physical Sciences Building", "Institute of Chemistry"].map(
      (label, id) => ({
        id,
        label,
        kind: "Office",
        icon: "office",
        open: () => open(label),
      }),
    ),
    tone: "building",
    at: { lat: 14.16, lng: 121.24 },
    screen: { x: 0, y: 0 },
  };
  mapToolsStore.show("group");
  render(GroupPage);
  await fireEvent.click(
    screen.getByRole("button", { name: "View Institute of Chemistry" }),
  );
  expect(open).toHaveBeenCalledWith("Institute of Chemistry");
  expect(mapToolsStore.open).toBe(false);
});
