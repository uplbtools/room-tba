import { test, expect } from "@playwright/test";
import { waitForAppBoot } from "../helpers/app";
import { openMapTools, openSettingsModal } from "../helpers/map-tools";

test.describe("map settings", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await waitForAppBoot(page);
  });

  test("settings opens", async ({ page }) => {
    await openSettingsModal(page);
  });

  // Terrain belongs to 3D in Layers; Settings has no map controls.
  test("terrain off by default", async ({ page }) => {
    await openMapTools(page);
    const layers = page.getByRole("dialog", { name: /^layers$/i });
    await layers.getByRole("switch", { name: "3D buildings" }).click();
    const terrainToggle = layers.getByRole("switch", { name: /^terrain$/i });
    await expect(terrainToggle).toBeVisible();
    await expect(terrainToggle).toHaveAttribute("aria-checked", "false");
  });
});
