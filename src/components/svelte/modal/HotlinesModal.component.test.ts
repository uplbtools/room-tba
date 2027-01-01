import { fireEvent, render, screen } from "@testing-library/svelte";
import { describe, expect, test, vi } from "vitest";
import {
  EMERGENCY_HOTLINE_CATEGORIES,
  emergencyHotlineTel,
} from "@constants/emergency-hotlines";
import HotlinesModal from "./HotlinesModal.svelte";
import { mountAtWidth } from "@test/layout-assertions";

describe("HotlinesModal", () => {
  test("911 and the closest help first; every number on request, at 320px", async () => {
    mountAtWidth(320);
    render(HotlinesModal);
    expect(
      screen.getByRole("link", {
        name: "Call National Emergency Hotline, 911",
      }),
    ).toHaveAttribute("href", "tel:911");
    expect(
      screen.getByRole("link", {
        name: "Call University Health Service, (049) 536 3247",
      }),
    ).toBeVisible();
    expect(screen.queryByText("Serve the People Brigade")).toBeNull();

    await fireEvent.click(
      screen.getByRole("button", { name: "See all hotlines" }),
    );
    const numbers = EMERGENCY_HOTLINE_CATEGORIES.flatMap((category) =>
      category.entries.flatMap((entry) => [...entry.numbers]),
    );
    const links = screen.getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual(
      numbers.map(emergencyHotlineTel),
    );
  });

  test("Save contacts downloads a vCard built on the device", async () => {
    const original = URL.createObjectURL;
    const createObjectURL = vi.fn(() => "blob:hotlines");
    URL.createObjectURL = createObjectURL;
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});

    render(HotlinesModal);
    await fireEvent.click(
      screen.getByRole("button", { name: "Save contacts" }),
    );

    expect(createObjectURL).toHaveBeenCalledTimes(1);
    const blob = (createObjectURL.mock.calls[0] as unknown as [Blob])[0];
    expect(blob.type).toContain("text/vcard");
    expect(click).toHaveBeenCalledTimes(1);
    click.mockRestore();
    URL.createObjectURL = original;
  });
});
