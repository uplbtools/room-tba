import { expect, test } from "@playwright/test";
import { waitForAppBoot } from "../helpers/app";
import { openCampusDirectory } from "../helpers/map-tools";

/**
 * Room TBA probable location (#846). The seed creates E2E 101 section C (LEC)
 * with no room. Its sibling AB (LEC) meets in E2E-101 this term, so the
 * sibling-room guess wins over the building fallbacks. Assigned sections must
 * never carry the hint.
 */
test.describe("probable location for Room TBA sections", () => {
  test("class browse shows the hedged hint for the unassigned section", async ({
    page,
  }) => {
    await page.goto("/");
    await waitForAppBoot(page);

    await openCampusDirectory(page, "classes");
    await expect(
      page.getByRole("heading", { name: "Classes", exact: true }).first(),
    ).toBeVisible({
      timeout: 10_000,
    });

    // The list leads to the course; its section with no room has the hint.
    await page.getByRole("button", { name: /^E2E 101 C/ }).click();
    await page.getByRole("button", { name: "Open E2E 101 C" }).click();

    await expect(
      page
        .getByText("Not in AMIS yet. Other sections meet in E2E-101.")
        .first(),
    ).toBeVisible({ timeout: 15_000 });
    await expect(
      page.getByRole("button", {
        name: /Show probable location of E2E 101 C on the map/i,
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Suggest a room" }),
    ).toHaveCount(1);

    // Exactly one hint: the assigned section (AB, in E2E-101) gets none.
    await expect(page.getByText(/Not in AMIS yet\./)).toHaveCount(1);
  });
});
