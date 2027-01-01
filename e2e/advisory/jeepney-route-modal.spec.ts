import { expect, test } from "@playwright/test";
import { waitForAppBoot } from "../helpers/app";
import { openCampusDirectory } from "../helpers/map-tools";

// Advisory (non-blocking): exercises the jeepney screens end to end.
test.describe("jeepney route details @advisory", () => {
  test("from the list to a route, its stops and one stop", async ({ page }) => {
    await page.goto("/");
    await waitForAppBoot(page);
    await openCampusDirectory(page, "jeepney");
    await page.getByRole("tab", { name: "On campus" }).click();
    await page.getByRole("button", { name: "View Kaliwa / Kanan" }).click();

    await expect(
      page.getByText("₱14 regular, ₱12 student, PWD or senior"),
    ).toBeVisible();
    await page.getByRole("tab", { name: "Kaliwa" }).click();
    await page.getByRole("button", { name: /^\d+ stops$/ }).click();
    await page.getByRole("button", { name: "Main Library" }).click();
    await expect(
      page.getByRole("heading", { name: "Main Library" }),
    ).toBeVisible();
    await expect(page.getByText(/^Kaliwa, stop \d+ of \d+/)).toBeVisible();
  });
});
