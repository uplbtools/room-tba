import { expect, test } from "@playwright/test";
import { suppressLandingModal, waitForAppBoot } from "../helpers/app";
import { openCampusDirectory } from "../helpers/map-tools";

test.describe("transit stop deep link", () => {
  test("stop panel opens with edit affordance, and browsing away closes it @desktop-only", async ({
    page,
  }) => {
    await suppressLandingModal(page);
    await page.goto("/transit/e2e-route/e2e-stop");
    await waitForAppBoot(page);

    const stopPanel = page.locator("#side-panel-details");
    await expect(stopPanel).toBeVisible({ timeout: 30_000 });
    await expect(
      stopPanel.getByRole("heading", { name: "E2E Stop" }),
    ).toBeVisible();
    // DB-backed stops carry id/version, so the editor toggle must render.
    await expect(
      page.getByRole("button", { name: /suggest an edit|edit stop/i }),
    ).toBeVisible();

    // Regression: the jeepney deep link used to trip
    // effect_update_depth_exceeded during boot (camera moves inside the
    // reactive flush), killing the Svelte scheduler — clicks everywhere
    // stopped working while hover styles kept running. Browsing to another
    // sidebar tab must still close the stop panel.
    await openCampusDirectory(page, "buildings");
    await expect(
      page.getByRole("heading", { name: "E2E Stop", level: 2 }),
    ).toBeHidden({
      timeout: 10_000,
    });
    // Leaving for another list takes the route's numbered stop pins with it.
    await expect(page.locator(".jeepney-stop-pin")).toHaveCount(0);
  });

  test("one tap reports a jeep at the stop @desktop-only", async ({ page }) => {
    await suppressLandingModal(page);
    await page.goto("/transit/e2e-route/e2e-stop");
    await waitForAppBoot(page);

    const reports = page.locator("#side-panel-details");
    await expect(reports).toBeVisible({ timeout: 30_000 });
    // The seeded stop may share its kerb with a bundled route: one row each.
    await expect(reports.getByText("No recent reports").first()).toBeVisible();

    await reports
      .getByRole("button", { name: "Jeep is here: E2E Route" })
      .click();
    await expect(
      reports.getByText("Thanks, we got your report."),
    ).toBeVisible();
    // The same button now asks the follow-up.
    await expect(
      reports.getByRole("button", { name: "It was full: E2E Route" }),
    ).toBeVisible();
    await expect(
      reports.getByRole("button", { name: "Jeep is here: E2E Route" }),
    ).toHaveCount(0);
  });
});
