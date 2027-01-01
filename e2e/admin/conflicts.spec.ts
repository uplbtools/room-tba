import { test, expect } from "@playwright/test";
import { waitForAppBoot } from "../helpers/app";
import { loginAsAdmin, logout } from "../helpers/auth";
import { openEntityEditor } from "../helpers/editor";
import { openRoom } from "../helpers/search";
import { bumpEntityVersion } from "../helpers/db";

test.describe("conflict handling", () => {
  test("stale room save surfaces conflict", async ({ page }) => {
    await page.goto("/");
    await waitForAppBoot(page);
    await loginAsAdmin(page);
    await openRoom(page);

    await openEntityEditor(page, "room");
    await bumpEntityVersion("rooms", 1);

    const directions = page.locator("#room-directions-editor");
    await directions.fill(`Conflict test ${Date.now()}`);
    await page
      .locator(".editor-field")
      .filter({ has: directions })
      .getByRole("button", { name: /^save$/i })
      .click();
    await expect(
      page.getByText(/conflict|stale|refresh|newer version/i).first(),
    ).toBeVisible({ timeout: 15_000 });
    await logout(page);
  });
});
