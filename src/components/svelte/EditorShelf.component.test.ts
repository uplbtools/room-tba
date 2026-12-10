import { render, screen } from "@testing-library/svelte";
import { beforeEach, describe, expect, test } from "vitest";
import EditorShelfHost from "@test/components/EditorShelfHost.svelte";
import {
  adminAuthStore,
  mapEditStore,
  proposalsStore,
} from "@lib/store.svelte";
import { mountAtWidth } from "@test/layout-assertions";

describe("EditorShelf", () => {
  beforeEach(() => {
    adminAuthStore.isLoggedIn = true;
    adminAuthStore.username = "e2e-admin";
    adminAuthStore.displayName = "E2E Admin";
    adminAuthStore.role = "admin";
    adminAuthStore.canPublish = true;
    adminAuthStore.canReview = true;
    mapEditStore.close();
    proposalsStore.pendingCount = 3;
  });

  test("renders signed-in controls in a single-column list at 320px", () => {
    mountAtWidth(320);
    render(EditorShelfHost);
    expect(screen.getByText(/signed in as admin/i)).toBeVisible();
    expect(screen.getByText("E2E Admin")).toBeVisible();

    const modeButton = screen.getByRole("button", {
      name: /turn on map edit/i,
    });
    expect(modeButton).toBeVisible();
    expect(modeButton).toHaveAttribute("aria-pressed", "false");

    expect(screen.getByRole("button", { name: /add to map/i })).toBeVisible();
    expect(screen.getByRole("button", { name: /add event/i })).toBeVisible();
    expect(
      screen.getByRole("button", { name: /review suggested edits/i }),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: /manage users/i })).toBeVisible();
    expect(
      screen.getByRole("button", { name: /account settings/i }),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: /sign out/i })).toBeVisible();
    expect(document.querySelector(".editor-shelf-action")).toBeTruthy();
  });

  test("reflects active map edit state on the mode button", () => {
    mapEditStore.toggle();
    render(EditorShelfHost);
    const modeButton = screen.getByRole("button", {
      name: /turn off map edit/i,
    });
    expect(modeButton).toHaveAttribute("aria-pressed", "true");
  });
});
