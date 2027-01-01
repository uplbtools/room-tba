import { fireEvent, render, screen, within } from "@testing-library/svelte";
import { beforeEach, describe, expect, test } from "vitest";
import ThemeSwitch from "./ThemeSwitch.svelte";

describe("ThemeSwitch", () => {
  beforeEach(() => {
    localStorage.removeItem("room-tba:theme");
    document.documentElement.dataset["theme"] = "light";
  });

  test("applies the picked theme and remembers it", async () => {
    render(ThemeSwitch);

    await fireEvent.click(screen.getByRole("button", { name: "Dark" }));
    expect(document.documentElement.dataset["theme"]).toBe("dark");
    expect(localStorage.getItem("room-tba:theme")).toBe("dark");

    await fireEvent.click(screen.getByRole("button", { name: "Light" }));
    expect(document.documentElement.dataset["theme"]).toBe("light");
    expect(localStorage.getItem("room-tba:theme")).toBe("light");
  });

  test("follows a change made by another switch", async () => {
    const first = render(ThemeSwitch);
    const second = render(ThemeSwitch);

    await fireEvent.click(
      within(second.container).getByRole("button", { name: "Dark" }),
    );
    expect(
      within(first.container).getByRole("button", { name: "Dark" }),
    ).toHaveAttribute("aria-pressed", "true");
  });
});
