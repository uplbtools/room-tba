import { fireEvent, render, screen } from "@testing-library/svelte";
import { afterEach, describe, expect, test, vi } from "vitest";
import PlannerGrid from "@ui/planner/PlannerGrid.svelte";
import type { PlannedSection } from "@lib/planner/types";

const lateLab: PlannedSection = {
  courseCode: "CMSC 100",
  section: "C-2L",
  type: "LAB",
  schedule: ["W 04:00PM-07:00PM"],
  roomCode: "ICS PC Lab 2",
  courseTitle: "Web Programming",
};

const rect = (
  left: number,
  top: number,
  width: number,
  height: number,
): DOMRect =>
  ({
    x: left,
    y: top,
    left,
    top,
    right: left + width,
    bottom: top + height,
    width,
    height,
    toJSON: () => ({}),
  }) as DOMRect;

describe("PlannerGrid", () => {
  const origInnerWidth = window.innerWidth;
  const origInnerHeight = window.innerHeight;

  afterEach(() => {
    vi.restoreAllMocks();
    Object.defineProperty(window, "innerWidth", {
      configurable: true,
      value: origInnerWidth,
    });
    Object.defineProperty(window, "innerHeight", {
      configurable: true,
      value: origInnerHeight,
    });
  });

  test("renders the block menu outside the clipped grid and flips above near the bottom edge", async () => {
    Object.defineProperty(window, "innerWidth", {
      configurable: true,
      value: 669,
    });
    Object.defineProperty(window, "innerHeight", {
      configurable: true,
      value: 867,
    });

    const onremove = vi.fn();
    const onopenroom = vi.fn();
    render(PlannerGrid, {
      sections: [lateLab],
      conflicts: [],
      onremove,
      onopenroom,
    });

    const blockBtn = screen.getByRole("button", { name: "CMSC 100 Lab C-2L" });
    vi.spyOn(blockBtn, "getBoundingClientRect").mockReturnValue(
      rect(240, 740, 120, 120),
    );
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
      function (this: HTMLElement) {
        if (this.classList.contains("planner-block__actions")) {
          return rect(0, 0, 200, 88);
        }
        if (this === blockBtn) {
          return rect(240, 740, 120, 120);
        }
        return rect(0, 0, 0, 0);
      },
    );

    await fireEvent.click(blockBtn);

    const menu = document.querySelector<HTMLElement>(".planner-block__actions");
    expect(menu).toBeTruthy();
    expect(menu?.closest(".planner-grid")).toBeNull();
    expect(Number.parseFloat(menu?.style.top ?? "0")).toBe(648);
    expect(Number.parseFloat(menu?.style.left ?? "0")).toBe(240);

    await fireEvent.click(screen.getByRole("button", { name: "Open room" }));
    expect(onopenroom).toHaveBeenCalledWith("ICS PC Lab 2");
    expect(document.querySelector(".planner-block__actions")).toBeNull();
  });

  test("clamps the block menu inside a narrow cover viewport when neither side fits", async () => {
    Object.defineProperty(window, "innerWidth", {
      configurable: true,
      value: 382,
    });
    Object.defineProperty(window, "innerHeight", {
      configurable: true,
      value: 580,
    });

    render(PlannerGrid, {
      sections: [lateLab],
      conflicts: [],
      onremove: vi.fn(),
      onopenroom: vi.fn(),
    });

    const blockBtn = screen.getByRole("button", { name: "CMSC 100 Lab C-2L" });
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
      function (this: HTMLElement) {
        if (this.classList.contains("planner-block__actions")) {
          return rect(0, 0, 210, 96);
        }
        if (this === blockBtn) {
          return rect(240, 20, 90, 540);
        }
        return rect(0, 0, 0, 0);
      },
    );

    await fireEvent.click(blockBtn);

    const menu = document.querySelector<HTMLElement>(".planner-block__actions");
    expect(menu).toBeTruthy();
    const left = Number.parseFloat(menu?.style.left ?? "0");
    const top = Number.parseFloat(menu?.style.top ?? "0");
    expect(left).toBeGreaterThanOrEqual(8);
    expect(left + 210).toBeLessThanOrEqual(382 - 8);
    expect(top).toBeGreaterThanOrEqual(8);
    expect(top + 96).toBeLessThanOrEqual(580 - 8);
  });
});
