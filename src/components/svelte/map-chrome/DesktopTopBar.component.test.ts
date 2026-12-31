import { render, screen } from "@testing-library/svelte";
import { describe, expect, test } from "vitest";
import DesktopTopBar from "./DesktopTopBar.svelte";

describe("DesktopTopBar", () => {
  test("primary nav ends in the You avatar, with no separate sign-in or wiki", () => {
    render(DesktopTopBar);
    expect(screen.getByRole("navigation", { name: "Primary" })).toBeVisible();
    for (const name of ["Map", "Today", "Planner"]) {
      expect(screen.getByRole("button", { name })).toBeVisible();
    }
    expect(screen.getByRole("button", { name: "You" })).toBeVisible();
    expect(screen.getByRole("link", { name: /GradeSim/i })).toHaveAttribute(
      "href",
      "https://gradesim.uplb.tools",
    );
    // Sign in and the Wiki live inside You, once.
    expect(
      screen.queryByRole("button", { name: /^(sign in|account)$/i }),
    ).toBeNull();
    expect(screen.queryByRole("link", { name: "Wiki" })).toBeNull();
  });
});
