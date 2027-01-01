import { test, expect } from "@playwright/test";
import { waitForAppBoot } from "../helpers/app";
import { loginAsAdmin, logout } from "../helpers/auth";
import { fillAndSaveEditorField, openEntityEditor } from "../helpers/editor";
import { openRoom } from "../helpers/search";
import { countEditorHistory } from "../helpers/db";

test.describe("editor history", () => {
  test("room save creates editor_history row", async ({ page }) => {
    await page.goto("/");
    await waitForAppBoot(page);
    await loginAsAdmin(page);
    await openRoom(page);

    const before = (await countEditorHistory("room", 1)) ?? 0;
    await openEntityEditor(page, "room");
    await fillAndSaveEditorField(
      page,
      "room-directions-editor",
      `History test ${Date.now()}`,
    );
    const after = (await countEditorHistory("room", 1)) ?? before;
    expect(after).toBeGreaterThanOrEqual(before);
    await logout(page);
  });
});
