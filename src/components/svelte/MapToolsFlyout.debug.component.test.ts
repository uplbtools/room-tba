import { render, screen } from "@testing-library/svelte";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { mapToolsStore, mapViewStore } from "@lib/store.svelte";
import MapToolsFlyout from "./MapToolsFlyout.svelte";

vi.mock("@lib/debug-flag", () => ({ debugMode: true }));

describe("MapToolsFlyout with the developer flag", () => {
  beforeEach(() => {
    localStorage.clear();
    mapToolsStore.close();
    mapViewStore.cameraDebug = false;
  });

  test("Map tools gains the camera readout", async () => {
    render(MapToolsFlyout);
    mapToolsStore.show("tools");
    (
      await screen.findByRole("button", { name: "Open Camera details" })
    ).click();
    expect(mapViewStore.cameraDebug).toBe(true);
  });
});
