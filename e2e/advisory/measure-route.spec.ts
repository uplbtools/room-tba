import { expect, test } from "@playwright/test";
import { waitForAppBoot } from "../helpers/app";
import { mapCanvasPoint } from "../helpers/map";
import { openMapTool } from "../helpers/map-tools";

// #848: measure a route: two taps, times for each way of going, and points
// that can be changed (all computed client-side on the vendored walk graph).
test.describe("measure route tool @advisory", () => {
  test("two taps give times; a point opens; Back ends the tool", async ({
    page,
  }) => {
    const pageErrors: Error[] = [];
    page.on("pageerror", (error) => pageErrors.push(error));
    await page.goto("/");
    await waitForAppBoot(page);
    await openMapTool(page, "Measure a route");
    await expect(page.getByText(/Tap the map to add your first/)).toBeVisible();

    for (const [x, y] of [
      [0.5, 0.3],
      [0.75, 0.45],
    ] as const) {
      const at = await mapCanvasPoint(page, x, y);
      await page.mouse.click(at.x, at.y);
    }
    await expect(
      page.getByRole("heading", { name: /, 2 points$/ }),
    ).toBeVisible({ timeout: 20_000 });
    await expect(
      page.getByRole("button", { name: /min\s*Walk$/ }),
    ).toHaveAttribute("aria-pressed", "true");

    await page.getByRole("button", { name: /^Change point 1/ }).click();
    await expect(page.getByRole("heading", { name: /^Point 1/ })).toBeVisible();
    await page.getByRole("button", { name: "Done" }).click();

    await page.goBack();
    await expect(page.getByRole("heading", { name: /points$/ })).toBeHidden();
    await expect(
      page.getByRole("button", { name: /^Change point/ }),
    ).toHaveCount(0);
    expect(pageErrors).toEqual([]);
  });
});
