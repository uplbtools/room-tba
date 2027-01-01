import { expect, test } from "@playwright/test";
import { suppressLandingModal, waitForAppBoot } from "../helpers/app";
import { openCampusDirectory } from "../helpers/map-tools";

/**
 * Nothing drawn on the map outlives its panel without a way to remove it: a
 * transient overlay either clears when its panel goes, or takes the filter
 * row with a Clear chip.
 */
test.describe("map overlays", () => {
  test("a jeepney route clears when another list opens", async ({ page }) => {
    await suppressLandingModal(page);
    await page.goto("/transit/e2e-route");
    await waitForAppBoot(page);

    const stopPins = page.locator(".jeepney-stop-pin");
    await expect(stopPins.first()).toBeAttached({ timeout: 30_000 });

    await openCampusDirectory(page, "buildings");
    await expect(stopPins).toHaveCount(0);
  });

  test("a layer left on names itself, and Clear turns it off", async ({
    page,
  }) => {
    await suppressLandingModal(page);
    await page.goto("/");
    await waitForAppBoot(page);

    await page.getByRole("button", { name: "Layers", exact: true }).click();
    const layers = page.getByRole("dialog", { name: "Layers" });
    await layers.getByRole("switch", { name: "Jeep & bus routes" }).click();
    await layers.getByRole("button", { name: "Close", exact: true }).click();

    const row = page.getByRole("toolbar", { name: "Map pin filters" });
    await expect(
      row.getByRole("button", { name: "Jeep routes" }),
    ).toBeVisible();
    await row.getByRole("button", { name: "Clear" }).click();
    await expect(row.getByRole("button", { name: "Dorms" })).toBeVisible();
  });
});
