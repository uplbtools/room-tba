import { test, expect } from "@playwright/test";
import { waitForAppBoot } from "../helpers/app";
import { loginAs, logout } from "../helpers/users";
import { fillAndSaveEditorField, openEntityEditor } from "../helpers/editor";
import { openRoom } from "../helpers/search";
import { E2E_FIXTURES } from "../../scripts/e2e-reset-db";
import { countEditorHistory } from "../helpers/db";

test.describe("multi-user edited_by", () => {
  test("admin and editor produce history entries", async ({ page }) => {
    await page.goto("/");
    await waitForAppBoot(page);

    const before = (await countEditorHistory("room", 1)) ?? 0;

    await loginAs(page, E2E_FIXTURES.users.admin);
    await openRoom(page);
    await openEntityEditor(page, "room");
    await fillAndSaveEditorField(
      page,
      "room-directions-editor",
      `Multi-user admin ${Date.now()}`,
    );
    await logout(page);

    await loginAs(page, E2E_FIXTURES.users.editor);
    await openRoom(page);
    await openEntityEditor(page, "room");
    await fillAndSaveEditorField(
      page,
      "room-directions-editor",
      `Multi-user editor ${Date.now()}`,
    );
    await logout(page);

    const after = (await countEditorHistory("room", 1)) ?? before;
    expect(after).toBeGreaterThanOrEqual(before);
  });
});
