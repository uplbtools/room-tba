import { fireEvent, render, screen } from "@testing-library/svelte";
import { beforeEach, describe, expect, test, vi } from "vitest";

// The screen's open-effect refreshes sections and finals over the network;
// answer with empty results so tests stay offline.
vi.stubGlobal(
  "fetch",
  vi.fn((input: RequestInfo | URL) =>
    Promise.resolve(
      new Response(
        String(input).includes("/api/classes")
          ? JSON.stringify({ rows: [], total: 0 })
          : "[]",
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    ),
  ),
);
import PlannerScreen from "@ui/planner/PlannerScreen.svelte";
import { plannerStore, sidebarStore, termStore } from "@lib/store.svelte";
import type { ClassMapValue } from "@lib/types";

const row = (overrides: Partial<ClassMapValue>): ClassMapValue => ({
  id: 1,
  courseCode: "CMSC 128",
  section: "AB-1L",
  type: "LEC",
  schedule: ["MW 07:00AM-08:00AM"],
  roomCode: "ICS MH1",
  directions: null,
  courseTitle: "Software Engineering",
  roomId: 1,
  termId: 1252,
  ...overrides,
});

const originalConfirm = window.confirm;

describe("PlannerScreen", () => {
  beforeEach(() => {
    localStorage.clear();
    termStore.activeTermId = 1252;
    plannerStore.plans = [];
    plannerStore.activePlanIdByTerm = {};
    plannerStore.resetHistory();
    vi.mocked(fetch).mockClear();
  });

  test("AMIS names have separate display slots and never prefill synced notes", () => {
    plannerStore.addOffering([row({})]);
    render(PlannerScreen);
    const slot = document.querySelector(
      "[data-amis-instructor]",
    ) as HTMLElement;
    expect(slot.dataset.term).toBe("1252");
    expect(slot.dataset.course).toBe("CMSC 128");
    expect(slot.dataset.section).toBe("AB-1L");
    expect(slot.dataset.type).toBe("LEC");
    expect(
      screen.getByRole("textbox", { name: "Professor for CMSC 128 LEC AB-1L" }),
    ).toHaveValue("");
  });

  test("renders as a dialog with course search and an empty grid", () => {
    render(PlannerScreen);
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(screen.getByPlaceholderText(/Search courses/i)).toBeVisible();
    expect(document.querySelector(".planner-grid")).toBeTruthy();
    expect(document.querySelectorAll(".planner-block")).toHaveLength(0);
  });

  test("embedded room links open room search while sections are loading", async () => {
    plannerStore.addOffering([row({})]);
    render(PlannerScreen, { embedded: true });
    const open = vi.spyOn(window, "open").mockImplementation(() => null);
    try {
      await fireEvent.click(document.querySelector(".planner-block__label")!);
      await fireEvent.click(
        await screen.findByRole("button", { name: "Open room" }),
      );
      expect(open).toHaveBeenCalledWith(
        "/?q=ICS+MH1&term=1252",
        "_blank",
        "noopener,noreferrer",
      );
    } finally {
      open.mockRestore();
    }
  });

  test("renders grid blocks and section list for a seeded plan", () => {
    plannerStore.addOffering([
      row({}),
      row({ id: 2, type: "LAB", schedule: ["F 01:00PM-04:00PM"] }),
    ]);
    render(PlannerScreen);
    // MW LEC = 2 blocks + F LAB = 1 block
    expect(document.querySelectorAll(".planner-block")).toHaveLength(3);
    // Sections list groups by course: a "CMSC 128" header + its parts.
    expect(
      document.querySelector(".planner-offering__course")?.textContent,
    ).toContain("CMSC 128");
    expect(
      [...document.querySelectorAll(".planner-offering__part-section")].map(
        (el) => el.textContent?.trim(),
      ),
    ).toContain("AB-1L");
    expect(screen.getByText("All clear")).toBeVisible();
  });

  test("shows conflict badge and outlines for overlapping sections", () => {
    plannerStore.addOffering([row({})]);
    plannerStore.addOffering([
      row({
        id: 5,
        courseCode: "MATH 27",
        section: "B-2",
        schedule: ["M 07:30AM-08:30AM"],
      }),
    ]);
    render(PlannerScreen);
    expect(screen.getByText("1 conflict")).toBeVisible();
    expect(
      document.querySelectorAll(".planner-block--conflict").length,
    ).toBeGreaterThan(0);
    // The side panel names the clash and when, not just a count.
    expect(
      screen.getByText("CMSC 128 AB-1L overlaps MATH 27 B-2"),
    ).toBeVisible();
    expect(document.querySelector(".planner-conflicts")?.textContent).toMatch(
      /Mon\s+7:30–8 AM/,
    );
    // Overlapping blocks share the column instead of stacking on each other.
    const widths = [
      ...document.querySelectorAll<HTMLElement>(".planner-block--conflict"),
    ].map((el) => el.style.width);
    expect(widths.every((w) => w.includes("50%"))).toBe(true);
  });

  // Regression: Escape anywhere (even in the search box) closed the planner.
  test("Escape in the search box clears it instead of closing the planner", async () => {
    sidebarStore.changeOpened("planner");
    render(PlannerScreen);
    const search = screen.getByPlaceholderText(
      /Search courses/i,
    ) as HTMLInputElement;
    // The trap moves focus to its first control in a microtask; wait it out.
    await Promise.resolve();
    search.focus();
    await fireEvent.input(search, { target: { value: "CHEM" } });
    await fireEvent.keyDown(search, { key: "Escape" });
    expect(search.value).toBe("");
    expect(sidebarStore.panelOpen).toBe("planner");
  });

  test("lists TBA sections under Unscheduled", () => {
    plannerStore.addOffering([
      row({ courseCode: "PE 2", section: "C-1", schedule: ["TBA"] }),
    ]);
    render(PlannerScreen);
    expect(screen.getByText("Unscheduled (TBA)")).toBeVisible();
    expect(document.querySelectorAll(".planner-block")).toHaveLength(0);
  });

  // Regression (#506 drag-to-switch-section): the store's `open` flag was
  // removed, but the refresh effect still gated on it, so section
  // alternatives were never fetched and dragging a block had no targets.
  test("fetches section alternatives on mount so drag-to-switch has targets", async () => {
    plannerStore.addOffering([row({})]);
    render(PlannerScreen);
    await vi.waitFor(() => {
      const urls = vi.mocked(fetch).mock.calls.map((c) => String(c[0]));
      expect(
        urls.some(
          (u) => u.includes("/api/classes") && u.includes("course_code=CMSC"),
        ),
      ).toBe(true);
    });
  });

  test("plan tabs switch between plans", async () => {
    plannerStore.addOffering([row({})]);
    plannerStore.createPlan();
    render(PlannerScreen);
    const tabs = screen.getAllByRole("tab");
    expect(tabs.map((t) => t.textContent?.trim())).toEqual([
      "Untitled Plan 1",
      "Untitled Plan 2",
    ]);
  });

  test("asks before deleting a plan that has classes", async () => {
    plannerStore.addOffering([row({})]);
    const label = plannerStore.activePlan?.label ?? "";
    const confirm = vi.fn(() => false);
    window.confirm = confirm;
    render(PlannerScreen);

    await fireEvent.click(
      screen.getByRole("button", { name: `Delete ${label}` }),
    );
    expect(confirm).toHaveBeenCalledWith(expect.stringContaining("1 class"));
    expect(plannerStore.activePlan?.sections).toHaveLength(1);

    confirm.mockReturnValue(true as never);
    await fireEvent.click(
      screen.getByRole("button", { name: `Delete ${label}` }),
    );
    expect(plannerStore.activePlan?.sections ?? []).toHaveLength(0);
    window.confirm = originalConfirm;
  });

  test("deletes an empty plan without asking", async () => {
    plannerStore.ensurePlanForActiveTerm();
    const label = plannerStore.activePlan?.label ?? "";
    const confirm = vi.fn(() => true);
    window.confirm = confirm;
    render(PlannerScreen);

    await fireEvent.click(
      screen.getByRole("button", { name: `Delete ${label}` }),
    );
    expect(confirm).not.toHaveBeenCalled();
    window.confirm = originalConfirm;
  });

  test("embedded Open in GradeSim calls onOpenGradeSim and prevents navigation", async () => {
    plannerStore.addOffering([row({})]);
    const onOpenGradeSim = vi.fn();
    render(PlannerScreen, { embedded: true, onOpenGradeSim });

    const link = screen.getByRole("link", { name: /Open in GradeSim/i });
    const click = new MouseEvent("click", { bubbles: true, cancelable: true });
    link.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(true);
    expect(onOpenGradeSim).toHaveBeenCalledWith({
      term: 1252,
      codes: ["CMSC 128"],
    });
  });

  test("ignores duplicate dotted lab rows returned by a parent prefix fetch", async () => {
    const chem18 = row({
      id: 10,
      courseCode: "CHEM 18",
      section: "B",
      type: "LEC",
      schedule: ["WF 09:00AM-10:30AM"],
    });
    const lab1 = row({
      id: 11,
      courseCode: "CHEM 18.1",
      section: "1L",
      type: "LAB",
      schedule: ["M 01:00PM-04:00PM"],
    });
    const lab2 = row({
      id: 12,
      courseCode: "CHEM 18.1",
      section: "2L",
      type: "LAB",
      schedule: ["M 01:00PM-04:00PM"],
    });
    vi.mocked(fetch).mockImplementation((input: RequestInfo | URL) => {
      const url = String(input);
      if (
        url.includes("course_code=CHEM+18.1") ||
        url.includes("course_code=CHEM%2018.1")
      ) {
        return Promise.resolve(
          new Response(JSON.stringify({ rows: [lab1, lab2], total: 2 }), {
            status: 200,
            headers: { "content-type": "application/json" },
          }),
        );
      }
      if (
        url.includes("course_code=CHEM+18") ||
        url.includes("course_code=CHEM%2018")
      ) {
        return Promise.resolve(
          new Response(
            JSON.stringify({ rows: [chem18, lab1, lab2], total: 3 }),
            { status: 200, headers: { "content-type": "application/json" } },
          ),
        );
      }
      return Promise.resolve(
        new Response(
          url.includes("/api/classes")
            ? JSON.stringify({ rows: [], total: 0 })
            : "[]",
          {
            status: 200,
            headers: { "content-type": "application/json" },
          },
        ),
      );
    });

    plannerStore.addOffering([chem18]);
    plannerStore.addOffering([lab1]);
    render(PlannerScreen);

    await vi.waitFor(() => {
      expect(
        vi
          .mocked(fetch)
          .mock.calls.filter((c) => String(c[0]).includes("/api/classes"))
          .length,
      ).toBe(2);
    });

    const labBlock = [
      ...document.querySelectorAll(".planner-block__label"),
    ].find((el) =>
      el.getAttribute("aria-label")?.includes("CHEM 18.1"),
    ) as HTMLElement;
    expect(labBlock).toBeTruthy();
    const pointerEvent = (type: string, opts: Record<string, unknown>) => {
      const ev = new Event(type, { bubbles: true, cancelable: true });
      Object.assign(ev, {
        pointerId: 1,
        pointerType: "mouse",
        button: 0,
        ...opts,
      });
      return ev;
    };
    labBlock.dispatchEvent(
      pointerEvent("pointerdown", { clientX: 10, clientY: 10 }),
    );
    labBlock.dispatchEvent(
      pointerEvent("pointermove", { clientX: 40, clientY: 40 }),
    );
    await vi.waitFor(() => {
      expect(document.querySelectorAll('[data-ghost="2L"]')).toHaveLength(1);
    });
    window.dispatchEvent(new Event("blur"));
    await vi.waitFor(() => {
      expect(document.querySelectorAll("[data-ghost]")).toHaveLength(0);
    });
  });

  test("Apply to AMIS opens the confirmation dialog and posts the plan payload", async () => {
    plannerStore.addOffering([
      row({ id: 1, section: "AB", type: "LEC" }),
      row({
        id: 2,
        section: "AB-1L",
        type: "LAB",
        schedule: ["F 01:00PM-04:00PM"],
      }),
    ]);
    plannerStore.addOffering([
      row({
        id: 3,
        courseCode: "MATH 27",
        section: "B-2",
        type: "LEC",
        schedule: ["M 10:00AM-11:00AM"],
      }),
    ]);
    const stale = plannerStore.activePlan?.sections.find(
      (section) => section.courseCode === "MATH 27",
    );
    if (stale) stale.stale = true;
    render(PlannerScreen);

    const postMessage = vi
      .spyOn(window, "postMessage")
      .mockImplementation(() => {});
    try {
      const apply = screen.getByRole("button", { name: "Apply to AMIS" });
      expect(apply).toBeEnabled();
      await fireEvent.click(apply);

      const dialog = screen.getByRole("alertdialog");
      expect(dialog).toHaveTextContent("Apply Schedule to AMIS?");
      expect(dialog).toHaveTextContent(
        "Continuing will remove your current AMIS schedule/bookmarked courses and replace it with the applied planner schedule.",
      );
      expect(postMessage).not.toHaveBeenCalled();

      await fireEvent.click(
        screen.getByRole("button", { name: "Yes, Continue" }),
      );
      expect(screen.queryByRole("alertdialog")).toBeNull();
      expect(postMessage).toHaveBeenCalledTimes(1);
      const call = postMessage.mock.calls[0];
      expect(call).toBeDefined();
      if (!call) return;
      const [message, origin] = call;
      expect(origin).toBe(window.location.origin);
      expect(message).toMatchObject({
        type: "ROOM_TBA_APPLY_AMIS",
        payload: {
          active: true,
          status: "applying",
          term: 1252,
          courses: [
            {
              courseCode: "CMSC 128",
              lectureSection: "AB",
              childSection: "AB-1L",
              sections: ["AB", "AB-1L"],
            },
          ],
        },
      });
    } finally {
      postMessage.mockRestore();
    }
  });

  test("Apply to AMIS cancel closes the confirmation without posting", async () => {
    plannerStore.addOffering([row({})]);
    render(PlannerScreen);
    const postMessage = vi
      .spyOn(window, "postMessage")
      .mockImplementation(() => {});
    try {
      await fireEvent.click(
        screen.getByRole("button", { name: "Apply to AMIS" }),
      );
      expect(screen.getByRole("alertdialog")).toBeVisible();
      await fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
      expect(screen.queryByRole("alertdialog")).toBeNull();
      expect(postMessage).not.toHaveBeenCalled();
    } finally {
      postMessage.mockRestore();
    }
  });

  test("Apply to AMIS warns about conflicts and never posts a conflicting plan", async () => {
    plannerStore.addOffering([row({})]);
    plannerStore.addOffering([
      row({
        id: 5,
        courseCode: "MATH 27",
        section: "B-2",
        schedule: ["M 07:30AM-08:30AM"],
      }),
    ]);
    render(PlannerScreen);
    const postMessage = vi
      .spyOn(window, "postMessage")
      .mockImplementation(() => {});
    try {
      await fireEvent.click(
        screen.getByRole("button", { name: "Apply to AMIS" }),
      );
      const dialog = screen.getByRole("alertdialog");
      expect(dialog).toHaveTextContent("Schedule needs attention");
      expect(dialog).toHaveTextContent(
        "CMSC 128 AB-1L overlaps MATH 27 B-2 in your planner on Mon",
      );
      expect(dialog).toHaveTextContent(
        "Create a valid, non-conflicting planner schedule before applying.",
      );
      expect(
        screen.queryByRole("button", { name: "Yes, Continue" }),
      ).toBeNull();
      expect(postMessage).not.toHaveBeenCalled();
      await fireEvent.click(screen.getByRole("button", { name: "Close" }));
      expect(screen.queryByRole("alertdialog")).toBeNull();
    } finally {
      postMessage.mockRestore();
    }
  });

  test("separates HK 12 activities into their own groups and removes only that one", async () => {
    plannerStore.addOffering([
      row({
        id: 11,
        courseCode: "HK 12",
        section: "BC1",
        type: "LAB",
        schedule: ["F 09:00AM-11:00AM"],
        roomCode: "SWIMMING POOL",
        courseTitle: "Human Kinetics Activities (SWIMMING (MALE))",
      }),
    ]);
    plannerStore.addOffering([
      row({
        id: 12,
        courseCode: "HK 12",
        section: "TU7",
        type: "LAB",
        schedule: ["Th 09:00AM-11:00AM"],
        roomCode: "BASKETBALL COURT",
        courseTitle: "Human Kinetics Activities (HANDBALL (FEMALE))",
      }),
    ]);
    render(PlannerScreen);

    expect(document.querySelectorAll(".planner-offering")).toHaveLength(2);
    expect(
      screen.getByText("Human Kinetics Activities (SWIMMING (MALE))"),
    ).toBeVisible();
    expect(
      screen.getByText("Human Kinetics Activities (HANDBALL (FEMALE))"),
    ).toBeVisible();
    const removeButtons = [
      ...document.querySelectorAll<HTMLButtonElement>(
        ".planner-offering__remove",
      ),
    ];
    expect(removeButtons).toHaveLength(2);
    await fireEvent.click(removeButtons[0]!);
    expect(plannerStore.activePlan?.sections.map((s) => s.section)).toEqual([
      "TU7",
    ]);
  });

  test("Apply to AMIS stays disabled until the plan has a non-stale section", async () => {
    plannerStore.ensurePlanForActiveTerm();
    render(PlannerScreen);
    expect(
      screen.getByRole("button", { name: "Apply to AMIS" }),
    ).toBeDisabled();
  });

  test("Undo and Redo buttons restore the planner state", async () => {
    plannerStore.addOffering([row({ id: 1, section: "AB", type: "LEC" })]);
    render(PlannerScreen);
    const undo = screen.getByRole("button", {
      name: "Undo last planner change",
    });
    const redo = screen.getByRole("button", {
      name: "Redo last planner change",
    });
    expect(undo).toBeEnabled();
    expect(redo).toBeDisabled();

    await fireEvent.click(undo);
    expect(plannerStore.activePlan?.sections ?? []).toEqual([]);
    expect(undo).toBeDisabled();
    expect(redo).toBeEnabled();

    await fireEvent.click(redo);
    expect(plannerStore.activePlan?.sections).toHaveLength(1);
    expect(undo).toBeEnabled();
    expect(redo).toBeDisabled();
  });

  test("Ctrl+Z and Ctrl+Y undo and redo, but not while typing", async () => {
    plannerStore.addOffering([row({ id: 1, section: "AB", type: "LEC" })]);
    plannerStore.addOffering([
      row({
        id: 2,
        courseCode: "MATH 27",
        section: "B-2",
        type: "LEC",
        schedule: ["T 10:00AM-11:00AM"],
      }),
    ]);
    render(PlannerScreen);
    const search = screen.getByPlaceholderText(
      /Search courses/i,
    ) as HTMLInputElement;

    await fireEvent.keyDown(search, { key: "z", ctrlKey: true });
    expect(plannerStore.activePlan?.sections).toHaveLength(2);

    await fireEvent.keyDown(window, { key: "z", ctrlKey: true });
    expect(plannerStore.activePlan?.sections.map((s) => s.courseCode)).toEqual(
      ["CMSC 128"],
    );

    await fireEvent.keyDown(window, { key: "y", ctrlKey: true });
    expect(plannerStore.activePlan?.sections.map((s) => s.courseCode)).toEqual(
      ["CMSC 128", "MATH 27"],
    );
  });
});
