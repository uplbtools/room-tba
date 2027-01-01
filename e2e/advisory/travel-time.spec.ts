import { expect, test } from "@playwright/test";
import { waitForAppBoot } from "../helpers/app";
import { mapCanvasPoint } from "../helpers/map";
import { openMapTool } from "../helpers/map-tools";

// #847: walking time. A tap picks where to start; what is in reach shows as
// areas, minute labels and a list (the graph loads lazily, all client-side).
test.describe("walking time tool @advisory", () => {
  test("a tap shows what is within ten minutes, and closing clears it", async ({
    page,
  }) => {
    const pageErrors: Error[] = [];
    page.on("pageerror", (error) => pageErrors.push(error));
    await page.goto("/");
    await waitForAppBoot(page);
    await openMapTool(page, "Walking time");
    await expect(
      page.getByRole("heading", { name: "Where are you starting from?" }),
    ).toBeVisible();

    const at = await mapCanvasPoint(page, 0.6, 0.35);
    await page.mouse.click(at.x, at.y);
    await expect(page.getByText(/\d+ buildings?.* in reach/)).toBeVisible({
      timeout: 20_000,
    });
    await page.getByRole("button", { name: /^See (the list|all)$/ }).click();
    await expect(
      page.getByRole("heading", { name: "Within 10 minutes" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Close", exact: true }).click();
    await page.getByRole("button", { name: "Close", exact: true }).click();
    await expect(page.getByText(/in reach/)).toBeHidden();
    expect(pageErrors).toEqual([]);
  });
});
