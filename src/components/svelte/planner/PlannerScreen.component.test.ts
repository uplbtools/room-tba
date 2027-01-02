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
import {
  plannerStore,
  sidebarStore,
  termStore,
  toastStore,
} from "@lib/store.svelte";
import type { ClassMapValue } from "@lib/types";
import {
  refreshForGradeSim,
  takeGradeSimRefresh,
} from "@lib/planner/gradesim-reconnect";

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
const defaultFetch = (input: RequestInfo | URL) =>
  Promise.resolve(
    new Response(
      String(input).includes("/api/classes")
        ? JSON.stringify({ rows: [], total: 0 })
        : "[]",
      { status: 200, headers: { "content-type": "application/json" } },
    ),
  );

describe("PlannerScreen", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    delete document.documentElement.dataset["gradesimConnected"];
    delete document.documentElement.dataset["gradesimApplyVersion"];
    delete document.documentElement.dataset["gradesimAuth"];
    delete document.documentElement.dataset["gradesimAuthStatus"];
    termStore.activeTermId = 1252;
    plannerStore.plans = [];
    plannerStore.activePlanIdByTerm = {};
    plannerStore.resetHistory();
    vi.mocked(fetch).mockClear();
    vi.mocked(fetch).mockImplementation(defaultFetch);
  });

  test("keeps the GradeSim refresh control accessible outside the collapsed notice", async () => {
    render(PlannerScreen);
    const slot = document.querySelector<HTMLElement>("[data-amis-connect]");
    expect(slot).toBeTruthy();
    expect(slot?.closest("details")).toBeNull();
    expect(slot?.hidden).toBe(true);
    document.documentElement.dataset["gradesimConnected"] = "true";
    await vi.waitFor(() => expect(slot?.hidden).toBe(false));
    expect(slot?.dataset["term"]).toBe("1252");
  });

  function installBridge(
    options: {
      loggedIn?: boolean;
      hangApply?: boolean;
      authCode?: string;
      authStatus?:
        | "authenticated"
        | "not_logged_in"
        | "wrong_route"
        | "session_expired"
        | "bridge_unavailable";
      authMarker?:
        | "authenticated"
        | "not_logged_in"
        | "wrong_route"
        | "session_expired"
        | "bridge_unavailable"
        | "unknown"
        | null;
      applyResult?: {
        ok: boolean;
        status?: string;
        code?: string;
        message?: string;
        error?: string;
        loggedOut?: boolean;
        failedItems?: {
          courseCode: string;
          section?: string;
          reason?: string;
        }[];
      };
    } = {},
  ) {
    document.documentElement.dataset["gradesimConnected"] = "true";
    document.documentElement.dataset["gradesimApplyVersion"] = "1";
    if (options.authMarker === null) {
      delete document.documentElement.dataset["gradesimAuth"];
      delete document.documentElement.dataset["gradesimAuthStatus"];
    } else {
      document.documentElement.dataset["gradesimAuth"] =
        options.authMarker ?? "authenticated";
      document.documentElement.dataset["gradesimAuthStatus"] =
        options.authMarker ?? "authenticated";
    }
    return vi
      .spyOn(window, "postMessage")
      .mockImplementation((message: unknown) => {
        const data = message as { type?: string; requestId?: string };
        if (data?.type === "ROOM_TBA_AMIS_AUTH_CHECK") {
          queueMicrotask(() => {
            const status =
              options.authStatus ??
              ((options.loggedIn ?? true) ? "authenticated" : "not_logged_in");
            const loggedIn = options.loggedIn ?? status === "authenticated";
            window.dispatchEvent(
              new MessageEvent("message", {
                data: {
                  type: "ROOM_TBA_AMIS_AUTH_RESULT",
                  requestId: data.requestId,
                  ok: loggedIn && status === "authenticated",
                  loggedIn,
                  status,
                  code: options.authCode ?? status.toUpperCase(),
                  error: loggedIn
                    ? undefined
                    : status === "wrong_route"
                      ? "Open the AMIS student enrollment page to apply your schedule."
                      : "Please log in to AMIS first before applying your schedule.",
                },
                origin: window.location.origin,
              }),
            );
          });
        } else if (data?.type === "ROOM_TBA_APPLY_AMIS" && !options.hangApply) {
          queueMicrotask(() => {
            window.dispatchEvent(
              new MessageEvent("message", {
                data: {
                  type: "ROOM_TBA_APPLY_AMIS_RESULT",
                  requestId: data.requestId,
                  runId: data.requestId,
                  ...(options.applyResult ?? {
                    ok: true,
                    status: "success",
                    code: "SUCCESS",
                    message: "Your schedule is now in AMIS.",
                  }),
                },
                origin: window.location.origin,
              }),
            );
          });
        }
      });
  }

  function postedMessages(spy: { mock: { calls: unknown[][] } }) {
    return spy.mock.calls.map((call) => call[0] as { type?: string });
  }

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

  test("switching views retains the active plan and its blocks", async () => {
    plannerStore.addOffering([row({})]);
    render(PlannerScreen);
    const list = screen.getByRole("button", { name: "List" });
    await fireEvent.click(list);
    expect(list).toHaveAttribute("aria-pressed", "true");
    await fireEvent.click(screen.getByRole("button", { name: "Week" }));
    expect(list).toHaveAttribute("aria-pressed", "false");
    expect(plannerStore.activePlan?.sections).toHaveLength(1);
    expect(document.querySelector(".planner-block")).toBeTruthy();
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

  test("Apply to AMIS checks login, confirms overwrite, posts the payload and clears the overlay", async () => {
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
    // Remove the non-applyable MATH 27 row so this test isolates the successful
    // CMSC 128 overwrite flow; stale-plan rejection has its own test below.
    plannerStore.removeCourse("MATH 27");
    vi.mocked(fetch).mockImplementation((input: RequestInfo | URL) => {
      const url = String(input);
      return Promise.resolve(
        new Response(
          url.includes("/api/classes")
            ? JSON.stringify({
                rows: [
                  row({ id: 1, section: "AB", type: "LEC" }),
                  row({
                    id: 2,
                    section: "AB-1L",
                    type: "LAB",
                    schedule: ["F 01:00PM-04:00PM"],
                  }),
                ],
                total: 2,
              })
            : "[]",
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      );
    });
    render(PlannerScreen);

    const postMessage = installBridge();
    try {
      const apply = screen.getByRole("button", { name: "Apply to AMIS" });
      expect(apply).toBeEnabled();
      await fireEvent.click(apply);

      const dialog = await screen.findByRole("alertdialog");
      expect(dialog).toHaveTextContent("Apply Schedule to AMIS?");
      expect(dialog).toHaveTextContent(
        "remove bookmarks outside this plan, keep matching sections and add the missing ones",
      );
      expect(dialog).toHaveTextContent(
        "It won’t enlist you or cancel any enrollment.",
      );
      expect(
        postedMessages(postMessage).some(
          (message) => message.type === "ROOM_TBA_APPLY_AMIS",
        ),
      ).toBe(false);
      expect(document.querySelector('[role="dialog"]')).toHaveAttribute(
        "data-apply-state",
        "confirming",
      );

      await fireEvent.click(
        screen.getByRole("button", { name: "Yes, Continue" }),
      );
      expect((await screen.findByRole("alertdialog")).textContent).toContain(
        "Schedule applied to AMIS",
      );
      const applyCall = postMessage.mock.calls.find(
        (call) => (call[0] as { type?: string }).type === "ROOM_TBA_APPLY_AMIS",
      );
      expect(applyCall).toBeDefined();
      if (!applyCall) return;
      const [message, origin] = applyCall;
      expect(origin).toBe(window.location.origin);
      expect(message).toMatchObject({
        type: "ROOM_TBA_APPLY_AMIS",
        requestId: expect.any(String),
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
      expect(document.querySelector("[data-apply-overlay]")).toBeNull();
      expect(document.querySelector('[role="dialog"]')).toHaveAttribute(
        "data-apply-state",
        "success",
      );
      await fireEvent.click(screen.getByRole("button", { name: "Close" }));
      expect(screen.queryByRole("alertdialog")).toBeNull();
    } finally {
      postMessage.mockRestore();
    }
  });

  test("Apply to AMIS cancel closes the confirmation without posting", async () => {
    plannerStore.addOffering([row({})]);
    render(PlannerScreen);
    const postMessage = installBridge();
    try {
      await fireEvent.click(
        screen.getByRole("button", { name: "Apply to AMIS" }),
      );
      expect(await screen.findByRole("alertdialog")).toBeVisible();
      await fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
      expect(screen.queryByRole("alertdialog")).toBeNull();
      expect(
        postedMessages(postMessage).some(
          (message) => message.type === "ROOM_TBA_APPLY_AMIS",
        ),
      ).toBe(false);
      expect(document.querySelector('[role="dialog"]')).toHaveAttribute(
        "data-apply-state",
        "cancelled",
      );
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
      const dialog = await screen.findByRole("alertdialog");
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

  test("an older bridge without login redirection still supports confirmation", async () => {
    plannerStore.addOffering([row({})]);
    render(PlannerScreen);
    const bridgeOptions = { loggedIn: false };
    const postMessage = installBridge(bridgeOptions);
    try {
      const apply = screen.getByRole("button", { name: "Apply to AMIS" });
      expect(apply).toBeEnabled();
      await fireEvent.click(apply);
      expect(await screen.findByText("Apply Schedule to AMIS?")).toBeVisible();
      expect(document.querySelector('[role="dialog"]')).toHaveAttribute(
        "data-apply-state",
        "confirming",
      );
      expect(screen.queryByText("Leave AMIS login")).toBeNull();
    } finally {
      postMessage.mockRestore();
    }
  });

  test("a legacy extension never receives a native Apply request", async () => {
    const planRow = row({});
    vi.mocked(fetch).mockImplementation(
      async () => new Response(JSON.stringify({ rows: [planRow], total: 1 })),
    );
    plannerStore.addOffering([planRow]);
    render(PlannerScreen);
    const post = installBridge();
    delete document.documentElement.dataset["gradesimApplyVersion"];
    try {
      await fireEvent.click(
        screen.getByRole("button", { name: "Apply to AMIS" }),
      );
      expect(await screen.findByText(/Update GradeSim/)).toBeVisible();
      expect(
        postedMessages(post).some((m) => m.type === "ROOM_TBA_APPLY_AMIS"),
      ).toBe(false);
      expect(document.querySelector("[data-apply-overlay]")).toBeNull();
    } finally {
      post.mockRestore();
    }
  });

  test("Apply to AMIS explains when the GradeSim extension bridge is missing", async () => {
    const planRow = row({});
    vi.mocked(fetch).mockImplementation((input: RequestInfo | URL) =>
      Promise.resolve(
        new Response(
          String(input).includes("/api/classes")
            ? JSON.stringify({ rows: [planRow], total: 1 })
            : "[]",
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      ),
    );
    plannerStore.addOffering([planRow]);
    render(PlannerScreen);
    const postMessage = vi
      .spyOn(window, "postMessage")
      .mockImplementation(() => {});
    try {
      await fireEvent.click(
        screen.getByRole("button", { name: "Apply to AMIS" }),
      );
      expect(await screen.findByText("Apply Schedule to AMIS?")).toBeVisible();
      await fireEvent.click(
        screen.getByRole("button", { name: "Yes, Continue" }),
      );
      const notice = document.querySelector<HTMLElement>("[data-apply-notice]");
      expect(notice).toBeTruthy();
      expect(notice).toHaveTextContent("GradeSim extension not connected");
      expect(notice).toHaveTextContent(
        "Install or enable the GradeSim extension",
      );
      expect(screen.queryByRole("alertdialog")).toBeNull();
      expect(document.querySelector('[role="dialog"]')).toHaveAttribute(
        "data-apply-state",
        "error",
      );
      expect(
        screen.getByRole("button", { name: "Apply to AMIS" }),
      ).toBeEnabled();
    } finally {
      postMessage.mockRestore();
    }
  });

  test("Apply to AMIS reports errors and removes the progress overlay", async () => {
    const planRow = row({});
    vi.mocked(fetch).mockImplementation((input: RequestInfo | URL) => {
      const url = String(input);
      return Promise.resolve(
        new Response(
          url.includes("/api/classes")
            ? JSON.stringify({ rows: [planRow], total: 1 })
            : "[]",
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      );
    });
    plannerStore.addOffering([planRow]);
    render(PlannerScreen);
    const postMessage = installBridge({
      applyResult: {
        ok: false,
        status: "failed",
        error: "AMIS rejected the Add control.",
      },
    });
    try {
      await fireEvent.click(
        screen.getByRole("button", { name: "Apply to AMIS" }),
      );
      expect(await screen.findByText("Apply Schedule to AMIS?")).toBeVisible();
      await fireEvent.click(
        screen.getByRole("button", { name: "Yes, Continue" }),
      );
      expect(
        await screen.findByText("AMIS rejected the Add control."),
      ).toBeVisible();
      expect(document.querySelector("[data-apply-overlay]")).toBeNull();
      expect(document.querySelector('[role="dialog"]')).toHaveAttribute(
        "data-apply-state",
        "error",
      );
      expect(
        screen.getByRole("button", { name: "Apply to AMIS" }),
      ).toBeEnabled();
    } finally {
      postMessage.mockRestore();
    }
  });

  test("Apply to AMIS rejects stale plans before opening confirmation", async () => {
    plannerStore.addOffering([row({ id: 1, section: "AB", type: "LEC" })]);
    const staleRow = plannerStore.activePlan?.sections.find(
      (item) => item.section === "AB",
    );
    if (staleRow) staleRow.stale = true;
    // A mixed plan (one stale + one applyable section) keeps the button
    // reachable so pre-confirmation validation rejects the stale section.
    plannerStore.addOffering([
      row({
        id: 2,
        courseCode: "MATH 27",
        section: "B-2",
        schedule: ["M 10:00AM-11:00AM"],
      }),
    ]);
    render(PlannerScreen);
    const postMessage = vi
      .spyOn(window, "postMessage")
      .mockImplementation(() => {});
    try {
      const apply = screen.getByRole("button", { name: "Apply to AMIS" });
      expect(apply).toBeEnabled();
      await fireEvent.click(apply);
      const dialog = await screen.findByRole("alertdialog");
      expect(dialog).toHaveTextContent("Stale plan");
      expect(dialog).toHaveTextContent("Refresh or rebuild the plan");
      expect(postMessage).not.toHaveBeenCalled();
    } finally {
      postMessage.mockRestore();
    }
  });

  function renderSavedPlan(embedded = false) {
    const planRow = row({});
    vi.mocked(fetch).mockImplementation(async (input: RequestInfo | URL) =>
      Response.json(
        String(input).includes("/api/classes")
          ? { rows: [planRow], total: 1 }
          : [],
      ),
    );
    plannerStore.addOffering([planRow]);
    return render(PlannerScreen, { embedded });
  }

  test("a login handoff keeps the plan and waits for another explicit Apply", async () => {
    renderSavedPlan();
    const options = { authCode: "LOGIN_OPENED", loggedIn: false };
    const post = installBridge(options);
    try {
      const apply = screen.getByRole("button", { name: "Apply to AMIS" });
      await fireEvent.click(apply);
      expect(
        await screen.findByText(/Sign in to AMIS with UPmail/),
      ).toBeVisible();
      expect(post.mock.calls[0]?.[0]).toMatchObject({
        type: "ROOM_TBA_AMIS_AUTH_CHECK",
        openLogin: true,
      });
      expect(screen.queryByRole("alertdialog")).toBeNull();
      expect(plannerStore.activePlan?.sections).toHaveLength(1);
      options.authCode = "AUTHENTICATED";
      options.loggedIn = true;
      await fireEvent.click(apply);
      expect(await screen.findByText("Apply Schedule to AMIS?")).toBeVisible();
      expect(postedMessages(post).map((m) => m.type)).toEqual([
        "ROOM_TBA_AMIS_AUTH_CHECK",
        "ROOM_TBA_AMIS_AUTH_CHECK",
      ]);
    } finally {
      post.mockRestore();
    }
  });

  test("the AMIS reminder opens sign-in without applying and clears after login", async () => {
    renderSavedPlan();
    const post = installBridge({
      authMarker: "not_logged_in",
      authCode: "LOGIN_OPENED",
      loggedIn: false,
    });
    try {
      expect(
        await screen.findByText(/Sign in to AMIS first to apply/),
      ).toBeVisible();
      expect(postedMessages(post)).toHaveLength(0);
      await fireEvent.click(screen.getByRole("button", { name: "Open AMIS" }));
      expect(
        await screen.findByText(/Sign in to AMIS with UPmail/),
      ).toBeVisible();
      expect(postedMessages(post)).toMatchObject([
        { type: "ROOM_TBA_AMIS_AUTH_CHECK", openLogin: true },
      ]);
      document.documentElement.dataset["gradesimAuthStatus"] = "authenticated";
      await vi.waitFor(() =>
        expect(document.querySelector("[data-apply-notice]")).toBeNull(),
      );
      expect(postedMessages(post)).toHaveLength(1);
      expect(screen.queryByText("Apply Schedule to AMIS?")).toBeNull();
    } finally {
      post.mockRestore();
    }
  });

  test("Open AMIS cannot apply or confirm when the user just signed in", async () => {
    renderSavedPlan();
    const post = installBridge({
      authMarker: "session_expired",
      loggedIn: true,
    });
    try {
      expect(
        await screen.findByText(/Your AMIS session expired/),
      ).toBeVisible();
      await fireEvent.click(screen.getByRole("button", { name: "Open AMIS" }));
      await vi.waitFor(() =>
        expect(screen.queryByText("Checking GradeSim…")).toBeNull(),
      );
      expect(screen.queryByText("Apply Schedule to AMIS?")).toBeNull();
      expect(postedMessages(post)).toMatchObject([
        { type: "ROOM_TBA_AMIS_AUTH_CHECK" },
      ]);
      document.documentElement.dataset["gradesimAuthStatus"] =
        "bridge_unavailable";
      await vi.waitFor(() =>
        expect(document.querySelector("[data-apply-notice]")).toBeNull(),
      );
    } finally {
      post.mockRestore();
    }
  });

  test("a restarting worker gets one read-only retry before confirmation", async () => {
    renderSavedPlan();
    const options = {
      authStatus: "bridge_unavailable" as
        | "bridge_unavailable"
        | "authenticated",
      authCode: "BRIDGE_UNREACHABLE",
    };
    const post = installBridge(options);
    try {
      await fireEvent.click(
        screen.getByRole("button", { name: "Apply to AMIS" }),
      );
      expect(await screen.findByText(/Reconnecting to GradeSim/)).toBeVisible();
      expect(screen.queryByRole("alertdialog")).toBeNull();
      options.authStatus = "authenticated";
      options.authCode = "AUTHENTICATED";
      expect(await screen.findByText("Apply Schedule to AMIS?")).toBeVisible();
      expect(postedMessages(post).map((m) => m.type)).toEqual([
        "ROOM_TBA_AMIS_AUTH_CHECK",
        "ROOM_TBA_AMIS_AUTH_CHECK",
      ]);
      expect(post.mock.calls[0]?.[0].requestId).not.toBe(
        post.mock.calls[1]?.[0].requestId,
      );
      expect(post.mock.calls[1]?.[0].openLogin).toBeUndefined();
    } finally {
      post.mockRestore();
    }
  });

  test("cancel stops the reconnect before a second probe or a reload", async () => {
    renderSavedPlan();
    const post = installBridge({ authStatus: "bridge_unavailable" });
    try {
      await fireEvent.click(
        screen.getByRole("button", { name: "Apply to AMIS" }),
      );
      await fireEvent.click(
        await screen.findByRole("button", { name: "Cancel" }),
      );
      await new Promise((resolve) => setTimeout(resolve, 400));
      expect(postedMessages(post)).toHaveLength(1);
      expect(document.querySelector("[data-apply-notice]")).toBeNull();
      expect(screen.queryByRole("alertdialog")).toBeNull();
      expect(takeGradeSimRefresh()).toBeNull();
    } finally {
      post.mockRestore();
    }
  });

  test("a visible confirmation survives monitor focus changes but not page hide", async () => {
    renderSavedPlan();
    const post = installBridge();
    try {
      await fireEvent.click(
        screen.getByRole("button", { name: "Apply to AMIS" }),
      );
      expect(await screen.findByText("Apply Schedule to AMIS?")).toBeVisible();
      await fireEvent(window, new Event("blur"));
      expect(screen.getByText("Apply Schedule to AMIS?")).toBeVisible();
      await fireEvent(window, new Event("pagehide"));
      expect(screen.queryByRole("alertdialog")).toBeNull();
      expect(postedMessages(post).map((m) => m.type)).toEqual([
        "ROOM_TBA_AMIS_AUTH_CHECK",
      ]);
    } finally {
      post.mockRestore();
    }
  });

  test("GradeSim progress prevents a refresh even if the final reply says disconnected", async () => {
    renderSavedPlan();
    const post = installBridge({ hangApply: true });
    try {
      await fireEvent.click(
        screen.getByRole("button", { name: "Apply to AMIS" }),
      );
      await fireEvent.click(
        await screen.findByRole("button", { name: "Yes, Continue" }),
      );
      const requestId = post.mock.calls[1]?.[0].requestId;
      for (const data of [
        { type: "ROOM_TBA_APPLY_AMIS_STATUS", active: true, status: "adding" },
        {
          type: "ROOM_TBA_APPLY_AMIS_RESULT",
          ok: false,
          code: "BRIDGE_UNREACHABLE",
        },
      ]) {
        window.dispatchEvent(
          new MessageEvent("message", {
            origin: window.location.origin,
            data: { ...data, requestId },
          }),
        );
      }
      expect(await screen.findByText(/Check Active Enlistment/)).toBeVisible();
      expect(postedMessages(post)).toHaveLength(2);
      expect(screen.queryByRole("alertdialog")).toBeNull();
      expect(takeGradeSimRefresh()).toBeNull();
    } finally {
      post.mockRestore();
    }
  });

  test("refresh requires saved plans and cannot repeat after the resume hint is consumed", () => {
    plannerStore.addOffering([row({})]);
    const plan = plannerStore.activePlan!;
    const replace = vi
      .spyOn(window.location, "replace")
      .mockImplementation(() => {});
    try {
      const saved = localStorage.getItem("room-tba-planner")!;
      localStorage.removeItem("room-tba-planner");
      expect(refreshForGradeSim(plan, plannerStore, true)).toBe(false);
      expect(replace).not.toHaveBeenCalled();
      localStorage.setItem("room-tba-planner", saved);
      expect(refreshForGradeSim(plan, plannerStore, true)).toBe(true);
      expect(replace).toHaveBeenCalledWith("/planner?term=1252");
      expect(takeGradeSimRefresh()).toMatchObject({
        planId: plan.id,
        reviewOnly: true,
      });
      expect(takeGradeSimRefresh()).toBeNull();
      expect(refreshForGradeSim(plan, plannerStore, false)).toBe(false);
      expect(replace).toHaveBeenCalledTimes(1);
    } finally {
      replace.mockRestore();
    }
  });

  test("a stale AMIS tab still has a live GradeSim worker", async () => {
    renderSavedPlan();
    const post = installBridge({
      authStatus: "bridge_unavailable",
      authCode: "AMIS_TAB_STALE",
    });
    try {
      await fireEvent.click(
        screen.getByRole("button", { name: "Apply to AMIS" }),
      );
      expect(await screen.findByText("Apply Schedule to AMIS?")).toBeVisible();
      expect(postedMessages(post)).toHaveLength(1);
      expect(takeGradeSimRefresh()).toBeNull();
    } finally {
      post.mockRestore();
    }
  });

  test("an embedded planner never refreshes the AMIS host after a lost connection", async () => {
    renderSavedPlan(true);
    const post = installBridge({
      applyResult: { ok: false, code: "BRIDGE_UNREACHABLE" },
    });
    try {
      await fireEvent.click(
        screen.getByRole("button", { name: "Apply to AMIS" }),
      );
      await fireEvent.click(
        await screen.findByRole("button", { name: "Yes, Continue" }),
      );
      expect(
        await screen.findByText(/refresh the AMIS tab and reopen/),
      ).toBeVisible();
      expect(screen.queryByRole("alertdialog")).toBeNull();
      expect(postedMessages(post)).toHaveLength(1);
      expect(takeGradeSimRefresh()).toBeNull();
    } finally {
      post.mockRestore();
    }
  });

  test("an unknown delivery never prompts for another Apply or reloads", async () => {
    renderSavedPlan();
    const post = installBridge({
      applyResult: { ok: false, code: "APPLY_DELIVERY_UNKNOWN" },
    });
    try {
      await fireEvent.click(
        screen.getByRole("button", { name: "Apply to AMIS" }),
      );
      await fireEvent.click(
        await screen.findByRole("button", { name: "Yes, Continue" }),
      );
      expect(await screen.findByText(/Check Active Enlistment/)).toBeVisible();
      expect(screen.queryByRole("alertdialog")).toBeNull();
      expect(postedMessages(post).map((m) => m.type)).toEqual([
        "ROOM_TBA_AMIS_AUTH_CHECK",
        "ROOM_TBA_APPLY_AMIS",
      ]);
      expect(takeGradeSimRefresh()).toBeNull();
    } finally {
      post.mockRestore();
    }
  });

  test("a stale reply after confirmation reconnects quietly and never replays Apply", async () => {
    const planRow = row({});
    vi.mocked(fetch).mockImplementation((input: RequestInfo | URL) =>
      Promise.resolve(
        Response.json(
          String(input).includes("/api/classes")
            ? { rows: [planRow], total: 1 }
            : [],
        ),
      ),
    );
    plannerStore.addOffering([planRow]);
    render(PlannerScreen);
    const post = installBridge({
      applyResult: {
        ok: false,
        status: "failed",
        error: "Reload the planner and check GradeSim.",
      },
    });
    try {
      await fireEvent.click(
        screen.getByRole("button", { name: "Apply to AMIS" }),
      );
      await fireEvent.click(
        await screen.findByRole("button", { name: "Yes, Continue" }),
      );
      expect(
        await screen.findByText(
          /GradeSim is connected. Check Active Enlistment/,
        ),
      ).toBeVisible();
      expect(screen.queryByRole("alertdialog")).toBeNull();
      expect(document.querySelector("[data-apply-overlay]")).toBeNull();
      expect(screen.queryByText(/BRIDGE_UNREACHABLE/)).toBeNull();
      expect(
        postedMessages(post).filter(
          (m) => m.type === "ROOM_TBA_AMIS_AUTH_CHECK",
        ),
      ).toHaveLength(2);
      expect(toastStore.message).not.toBe("Applying schedule to AMIS…");
      expect(plannerStore.activePlan?.sections).toHaveLength(1);
      expect(
        postedMessages(post).filter((m) => m.type === "ROOM_TBA_APPLY_AMIS"),
      ).toHaveLength(1);
    } finally {
      post.mockRestore();
    }
  });

  test("Apply to AMIS error dialog reports quarantined items with Retry and Copy Diagnostics", async () => {
    const planRow = row({});
    vi.mocked(fetch).mockImplementation((input: RequestInfo | URL) =>
      Promise.resolve(
        new Response(
          String(input).includes("/api/classes")
            ? JSON.stringify({ rows: [planRow], total: 1 })
            : "[]",
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      ),
    );
    plannerStore.addOffering([planRow]);
    render(PlannerScreen);
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    const postMessage = installBridge({
      applyResult: {
        ok: false,
        status: "partial",
        code: "PARTIAL_APPLY",
        error: "New schedule application done with 1 quarantined course(s).",
        failedItems: [
          {
            courseCode: "CHEM 192",
            section: "EF1L",
            reason: "Add control missing",
          },
        ],
      },
    });
    try {
      await fireEvent.click(
        screen.getByRole("button", { name: "Apply to AMIS" }),
      );
      expect(await screen.findByText("Apply Schedule to AMIS?")).toBeVisible();
      await fireEvent.click(
        screen.getByRole("button", { name: "Yes, Continue" }),
      );
      const dialog = await screen.findByRole("alertdialog");
      expect(dialog).toHaveTextContent("Schedule partially applied");
      expect(dialog).toHaveTextContent("CHEM 192 EF1L");
      expect(dialog).toHaveTextContent("Add control missing");
      const summary = document.querySelector("[data-apply-error-summary]");
      expect(summary).toHaveTextContent("1 course(s) quarantined");
      expect(document.querySelector("[data-apply-overlay]")).toBeNull();
      expect(
        screen.getByRole("button", { name: "Copy Diagnostics" }),
      ).toBeVisible();
      await fireEvent.click(
        screen.getByRole("button", { name: "Copy Diagnostics" }),
      );
      await vi.waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
      const copied = String(writeText.mock.calls[0]?.[0] ?? "");
      expect(copied).toContain("PARTIAL_APPLY");
      expect(copied).toContain("CHEM 192");
      expect(copied).not.toMatch(/Bearer\s+[A-Za-z0-9]/);
      await fireEvent.click(screen.getByRole("button", { name: "Retry" }));
      expect(await screen.findByText("Apply Schedule to AMIS?")).toBeVisible();
      expect(document.querySelector('[role="dialog"]')).toHaveAttribute(
        "data-apply-state",
        "confirming",
      );
    } finally {
      postMessage.mockRestore();
    }
  });

  test("Apply to AMIS button sits beside the single native Undo/Redo pair", async () => {
    plannerStore.addOffering([row({})]);
    render(PlannerScreen);
    const apply = await screen.findByRole("button", { name: "Apply to AMIS" });
    const history = document.querySelector(".planner-history");
    expect(history).toBeTruthy();
    expect(history?.contains(apply)).toBe(true);
    expect(
      document.querySelectorAll('[data-gradesim-apply-native="true"]'),
    ).toHaveLength(1);
    expect(document.querySelectorAll(".planner-history-btn")).toHaveLength(2);
    expect(screen.getAllByRole("button", { name: /Undo|Redo/i })).toHaveLength(
      2,
    );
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

  test("Apply to AMIS stays available without a plan and warns on click", async () => {
    plannerStore.ensurePlanForActiveTerm();
    render(PlannerScreen);
    const apply = screen.getByRole("button", { name: "Apply to AMIS" });
    expect(apply).toBeEnabled();
    expect(apply).not.toHaveAttribute("aria-disabled", "true");
    await fireEvent.click(apply);
    expect(await screen.findByText("Nothing to apply")).toBeVisible();
    expect(
      screen.getByText(/Add at least one scheduled course/i),
    ).toBeVisible();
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
    expect(plannerStore.activePlan?.sections.map((s) => s.courseCode)).toEqual([
      "CMSC 128",
    ]);

    await fireEvent.keyDown(window, { key: "y", ctrlKey: true });
    expect(plannerStore.activePlan?.sections.map((s) => s.courseCode)).toEqual([
      "CMSC 128",
      "MATH 27",
    ]);
  });

  test("logged-out planner stays usable and Apply to AMIS stays enabled", async () => {
    const planRow = row({});
    vi.mocked(fetch).mockImplementation((input: RequestInfo | URL) => {
      const url = String(input);
      return Promise.resolve(
        new Response(
          url.includes("/api/classes")
            ? JSON.stringify({ rows: [planRow], total: 1 })
            : "[]",
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      );
    });
    plannerStore.addOffering([planRow]);
    render(PlannerScreen);
    const postMessage = installBridge({
      loggedIn: false,
      authMarker: "not_logged_in",
    });
    try {
      const apply = await screen.findByRole("button", {
        name: "Apply to AMIS",
      });
      await vi.waitFor(() => expect(apply).toBeEnabled());
      expect(apply).toHaveAttribute(
        "title",
        "Replace your AMIS schedule with this plan",
      );
      expect(apply).not.toHaveAttribute("aria-disabled", "true");
      const search = screen.getByPlaceholderText(/Search courses/i);
      expect(search).toBeEnabled();
      await fireEvent.input(search, { target: { value: "CMSC" } });
      expect(search).toHaveValue("CMSC");
      expect(
        screen.getByRole("button", { name: "Undo last planner change" }),
      ).toBeEnabled();
      await fireEvent.click(apply);
      expect(await screen.findByText("Apply Schedule to AMIS?")).toBeVisible();
      expect(document.querySelector('[role="dialog"]')).toHaveAttribute(
        "data-apply-state",
        "confirming",
      );
    } finally {
      postMessage.mockRestore();
    }
  });

  test("expired and unavailable AMIS markers keep Apply to AMIS enabled", async () => {
    const planRow = row({});
    vi.mocked(fetch).mockImplementation((input: RequestInfo | URL) => {
      const url = String(input);
      return Promise.resolve(
        new Response(
          url.includes("/api/classes")
            ? JSON.stringify({ rows: [planRow], total: 1 })
            : "[]",
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      );
    });
    plannerStore.addOffering([planRow]);
    render(PlannerScreen);
    const postMessage = installBridge({
      loggedIn: false,
      authStatus: "session_expired",
      authMarker: "session_expired",
    });
    try {
      const apply = await screen.findByRole("button", {
        name: "Apply to AMIS",
      });
      await vi.waitFor(() => expect(apply).toBeEnabled());
      expect(apply).toHaveAttribute(
        "title",
        "Replace your AMIS schedule with this plan",
      );
      document.documentElement.dataset["gradesimAuth"] = "authenticated";
      document.documentElement.dataset["gradesimAuthStatus"] = "authenticated";
      await vi.waitFor(() => expect(apply).toBeEnabled());
      document.documentElement.dataset["gradesimAuth"] = "session_expired";
      document.documentElement.dataset["gradesimAuthStatus"] =
        "session_expired";
      await vi.waitFor(() => expect(apply).toBeEnabled());
      expect(apply).not.toHaveAttribute("aria-disabled", "true");
      expect(apply).not.toHaveAttribute("aria-busy", "true");
      document.documentElement.dataset["gradesimAuth"] = "bridge_unavailable";
      document.documentElement.dataset["gradesimAuthStatus"] =
        "bridge_unavailable";
      await vi.waitFor(() => expect(apply).toBeEnabled());
      expect(apply).toHaveAttribute(
        "title",
        "Replace your AMIS schedule with this plan",
      );
    } finally {
      postMessage.mockRestore();
    }
  });

  test("wrong-route AMIS login keeps Apply available and proceeds to confirmation", async () => {
    plannerStore.addOffering([row({})]);
    render(PlannerScreen);
    const postMessage = installBridge({
      loggedIn: true,
      authStatus: "wrong_route",
      authMarker: "authenticated",
    });
    try {
      const apply = await screen.findByRole("button", {
        name: "Apply to AMIS",
      });
      expect(apply).toBeEnabled();
      await fireEvent.click(apply);
      expect(await screen.findByText("Apply Schedule to AMIS?")).toBeVisible();
      expect(document.querySelector('[role="dialog"]')).toHaveAttribute(
        "data-apply-state",
        "confirming",
      );
    } finally {
      postMessage.mockRestore();
    }
  });

  test("AMIS login clears wrong-route errors and refreshes planner classes once", async () => {
    const planRow = row({});
    vi.mocked(fetch).mockImplementation((input: RequestInfo | URL) => {
      const url = String(input);
      return Promise.resolve(
        new Response(
          url.includes("/api/classes")
            ? JSON.stringify({ rows: [planRow], total: 1 })
            : "[]",
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      );
    });
    plannerStore.addOffering([planRow]);
    render(PlannerScreen);
    const postMessage = installBridge({
      loggedIn: false,
      authStatus: "wrong_route",
      authMarker: "authenticated",
    });
    const classCalls = () =>
      vi
        .mocked(fetch)
        .mock.calls.filter((call) => String(call[0]).includes("/api/classes"))
        .length;
    try {
      await vi.waitFor(() => expect(classCalls()).toBeGreaterThan(0));
      document.documentElement.dataset["gradesimAuth"] = "not_logged_in";
      document.documentElement.dataset["gradesimAuthStatus"] = "not_logged_in";
      const apply = await screen.findByRole("button", {
        name: "Apply to AMIS",
      });
      expect(apply).toBeEnabled();
      // Let any initial refresh effects settle so only the login refresh is
      // counted below.
      await new Promise((resolve) => setTimeout(resolve, 25));
      const beforeLogin = classCalls();

      document.documentElement.dataset["gradesimAuth"] = "authenticated";
      document.documentElement.dataset["gradesimAuthStatus"] = "authenticated";
      await vi.waitFor(() => expect(classCalls()).toBe(beforeLogin + 1));
      expect(apply).toBeEnabled();
      expect(screen.queryByRole("alertdialog")).toBeNull();
      expect(document.querySelector('[role="dialog"]')).toHaveAttribute(
        "data-apply-state",
        "idle",
      );

      // Repeating the authenticated marker does not trigger another refresh.
      document.documentElement.setAttribute(
        "data-gradesim-auth",
        "authenticated",
      );
      await new Promise((resolve) => setTimeout(resolve, 25));
      expect(classCalls()).toBe(beforeLogin + 1);
    } finally {
      postMessage.mockRestore();
    }
  });

  test("planner restart message clears an open confirmation without reloading", async () => {
    plannerStore.addOffering([row({})]);
    render(PlannerScreen);
    const postMessage = installBridge();
    try {
      await fireEvent.click(
        await screen.findByRole("button", { name: "Apply to AMIS" }),
      );
      expect(await screen.findByText("Apply Schedule to AMIS?")).toBeVisible();
      window.dispatchEvent(
        new MessageEvent("message", {
          data: { type: "GRADESIM_PLANNER_RESTART" },
          origin: window.location.origin,
          source: window,
        }),
      );
      await vi.waitFor(() =>
        expect(document.querySelector('[role="dialog"]')).toHaveAttribute(
          "data-apply-state",
          "idle",
        ),
      );
      expect(screen.queryByText("Apply Schedule to AMIS?")).toBeNull();
    } finally {
      postMessage.mockRestore();
    }
  });

  test("planner restart clears an in-flight apply overlay and allows applying again", async () => {
    const lec = row({ id: 1, section: "AB", type: "LEC" });
    const lab = row({
      id: 2,
      section: "AB-1L",
      type: "LAB",
      schedule: ["F 01:00PM-04:00PM"],
    });
    plannerStore.addOffering([lec, lab]);
    vi.mocked(fetch).mockImplementation((input: RequestInfo | URL) => {
      const url = String(input);
      return Promise.resolve(
        new Response(
          url.includes("/api/classes")
            ? JSON.stringify({ rows: [lec, lab], total: 2 })
            : "[]",
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      );
    });
    const { rerender } = render(PlannerScreen);
    const postMessage = installBridge({ hangApply: true });
    try {
      await fireEvent.click(
        screen.getByRole("button", { name: "Apply to AMIS" }),
      );
      expect(await screen.findByText("Apply Schedule to AMIS?")).toBeVisible();
      await fireEvent.click(
        screen.getByRole("button", { name: "Yes, Continue" }),
      );
      await rerender({ liveLoads: 1 });
      await vi.waitFor(() => {
        expect(document.querySelector('[role="dialog"]')).toHaveAttribute(
          "data-apply-state",
          "applying",
        );
        expect(document.querySelector("[data-apply-overlay]")).toBeTruthy();
      });
      expect(
        screen.getByRole("button", { name: "Apply to AMIS" }),
      ).toBeDisabled();
      expect(
        postedMessages(postMessage).some(
          (message) => message.type === "ROOM_TBA_APPLY_AMIS",
        ),
      ).toBe(true);

      window.dispatchEvent(
        new MessageEvent("message", {
          data: { type: "GRADESIM_PLANNER_RESTART" },
          origin: window.location.origin,
          source: window,
        }),
      );
      await vi.waitFor(() => {
        expect(document.querySelector('[role="dialog"]')).toHaveAttribute(
          "data-apply-state",
          "idle",
        );
        expect(document.querySelector("[data-apply-overlay]")).toBeNull();
      });
      const applyAgain = screen.getByRole("button", { name: "Apply to AMIS" });
      expect(applyAgain).toBeEnabled();
      await fireEvent.click(applyAgain);
      expect(await screen.findByText("Apply Schedule to AMIS?")).toBeVisible();
      expect(document.querySelector('[role="dialog"]')).toHaveAttribute(
        "data-apply-state",
        "confirming",
      );
    } finally {
      postMessage.mockRestore();
    }
  });

  test("Apply button watchdog restores aria/disabled state after external DOM churn", async () => {
    const lec = row({ id: 1, section: "AB", type: "LEC" });
    const lab = row({
      id: 2,
      section: "AB-1L",
      type: "LAB",
      schedule: ["F 01:00PM-04:00PM"],
    });
    plannerStore.addOffering([lec, lab]);
    vi.mocked(fetch).mockImplementation((input: RequestInfo | URL) => {
      const url = String(input);
      return Promise.resolve(
        new Response(
          url.includes("/api/classes")
            ? JSON.stringify({ rows: [lec, lab], total: 2 })
            : "[]",
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      );
    });
    render(PlannerScreen);
    const postMessage = installBridge({ hangApply: true });
    try {
      const apply = await screen.findByRole("button", {
        name: "Apply to AMIS",
      });
      await fireEvent.click(apply);
      expect(await screen.findByText("Apply Schedule to AMIS?")).toBeVisible();
      await fireEvent.click(
        screen.getByRole("button", { name: "Yes, Continue" }),
      );
      await vi.waitFor(() => {
        expect(document.querySelector('[role="dialog"]')).toHaveAttribute(
          "data-apply-state",
          "applying",
        );
      });
      expect(apply).toBeDisabled();
      expect(apply).toHaveAttribute("aria-busy", "true");
      // Simulate a remount/sibling mutation trying to unlock the button mid-run.
      apply.disabled = false;
      apply.setAttribute("aria-disabled", "false");
      apply.setAttribute("aria-busy", "false");
      await vi.waitFor(() => {
        expect(apply).toBeDisabled();
        expect(apply).toHaveAttribute("aria-disabled", "true");
        expect(apply).toHaveAttribute("aria-busy", "true");
      });
      expect(
        document.querySelectorAll('[data-gradesim-apply-native="true"]'),
      ).toHaveLength(1);

      window.dispatchEvent(
        new MessageEvent("message", {
          data: { type: "GRADESIM_PLANNER_RESTART" },
          origin: window.location.origin,
          source: window,
        }),
      );
      await vi.waitFor(() => {
        expect(document.querySelector('[role="dialog"]')).toHaveAttribute(
          "data-apply-state",
          "idle",
        );
      });
      const idleApply = screen.getByRole("button", { name: "Apply to AMIS" });
      expect(idleApply).toBeEnabled();
      // A stale disabled state after restart must not leave Apply stuck.
      idleApply.disabled = true;
      idleApply.setAttribute("aria-disabled", "true");
      idleApply.setAttribute("aria-busy", "true");
      await vi.waitFor(() => {
        expect(idleApply).toBeEnabled();
        expect(idleApply).toHaveAttribute("aria-disabled", "false");
        expect(idleApply).toHaveAttribute("aria-busy", "false");
      });
      expect(
        screen.getAllByRole("button", { name: "Apply to AMIS" }),
      ).toHaveLength(1);
    } finally {
      postMessage.mockRestore();
    }
  });
});
