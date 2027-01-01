import { fireEvent, render, screen } from "@testing-library/svelte";
import { beforeEach, describe, expect, test, vi } from "vitest";
import PlannerCreateSchedule from "./PlannerCreateSchedule.svelte";
import { getSchedulerClasses } from "@lib/planner/scheduler-classes.js";
import { generateRandomizedSchedule } from "@lib/planner/gradesim-engine.js";
import { plannerStore, termStore, toastStore } from "@lib/store.svelte";
import type { ClassMapValue } from "@lib/types";

vi.mock("@lib/planner/scheduler-classes.js", () => ({
  getSchedulerClasses: vi.fn(async () => []),
}));
vi.mock("@lib/planner/gradesim-engine.js", () => ({
  generateRandomizedSchedule: vi.fn(),
}));

const row = (overrides: Partial<ClassMapValue>): ClassMapValue => ({
  id: 1,
  termId: 1262,
  courseCode: "CMSC 12",
  section: "Y",
  type: "LEC",
  schedule: ["TTh 04:00PM-05:00PM"],
  roomCode: "EAA LH",
  directions: null,
  courseTitle: "Foundations of Computer Science",
  roomId: 1,
  ...overrides,
});

function query<T extends Element>(selector: string): T {
  const element = document.querySelector<T>(selector);
  expect(element).toBeTruthy();
  if (!element) throw new Error(`Missing ${selector}`);
  return element;
}

const generatedSection = {
  courseCode: "CMSC 12",
  section: "Y",
  type: "LEC",
  schedule: ["TTh 04:00PM-05:00PM"],
  roomCode: "EAA LH",
  courseTitle: "Foundations of Computer Science",
};

const generatedResult = {
  ok: true as const,
  entry: {
    key: "1-1",
    year: 1,
    sem: "1",
    label: "1st Year — 1st Sem",
    codes: ["CMSC 12"],
  },
  sections: [generatedSection],
  missing: [] as string[],
  overlaps: 0,
  blockedMissCount: 0,
  blockedMissCodes: [] as string[],
  method: "Method 0",
};

beforeEach(() => {
  localStorage.clear();
  termStore.activeTermId = 1262;
  plannerStore.plans = [];
  plannerStore.activePlanIdByTerm = {};
  vi.clearAllMocks();
  vi.mocked(getSchedulerClasses).mockResolvedValue([row({})]);
  vi.mocked(generateRandomizedSchedule).mockResolvedValue(generatedResult);
});

async function openCreateModal(overrides: Record<string, unknown> = {}) {
  const ongenerated = vi.fn();
  render(PlannerCreateSchedule, {
    open: true,
    programCode: "BSCS",
    yearKey: "1-1",
    customCodes: [],
    scopeLabel: "BS Computer Science — 1st Year — 1st Sem",
    ongenerated,
    ...overrides,
  });
  await vi.waitFor(() =>
    expect(document.querySelectorAll(".grid-cell").length).toBe(72),
  );
  return ongenerated;
}

describe("PlannerCreateSchedule", () => {
  test("cancels a pending schedule when the selected term changes", async () => {
    const ongenerated = await openCreateModal();
    const pending = Promise.withResolvers<ClassMapValue[]>();
    vi.mocked(getSchedulerClasses).mockReturnValueOnce(pending.promise);
    await fireEvent.click(screen.getByRole("button", { name: "New plan tab" }));
    termStore.activeTermId = 1252;
    await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    pending.resolve([row({})]);
    await pending.promise;
    expect(generateRandomizedSchedule).not.toHaveBeenCalled();
    expect(ongenerated).not.toHaveBeenCalled();
    expect(plannerStore.plans).toHaveLength(0);
  });

  test("opens with the 1-hour grid default and switches between 1 hour, 30 mins and 15 mins", async () => {
    await openCreateModal();
    const mode = query<HTMLSelectElement>(".grid-mode select");
    expect(mode.value).toBe("60");
    expect([...mode.options].map((option) => option.textContent)).toEqual([
      "1 hour",
      "30 mins",
      "15 mins",
    ]);
    expect(document.querySelectorAll(".grid-cell")).toHaveLength(72);
    expect(document.querySelectorAll(".blocked-row")).toHaveLength(6);
    expect(
      document.querySelector('[data-grid-hint="true"]')?.textContent,
    ).toContain("click the time/day labels to block or unblock all slots");

    await fireEvent.change(mode, { target: { value: "30" } });
    expect(document.querySelectorAll(".grid-cell")).toHaveLength(144);
    await fireEvent.change(mode, { target: { value: "15" } });
    expect(document.querySelectorAll(".grid-cell")).toHaveLength(288);
    await fireEvent.change(mode, { target: { value: "60" } });
    expect(document.querySelectorAll(".grid-cell")).toHaveLength(72);
  });

  test("blocks cells, days and time ranges into per-term preferences without chips", async () => {
    await openCreateModal();
    const firstCell = query<HTMLButtonElement>('.grid-cell[data-minute="420"]');
    await fireEvent.click(firstCell);
    expect(firstCell.getAttribute("aria-pressed")).toBe("true");
    expect(
      JSON.parse(localStorage.getItem("rtba-planner-blocked-slots") ?? "{}"),
    ).toEqual({
      "1262": ["M-07:00", "M-07:15", "M-07:30", "M-07:45"],
    });
    expect(document.querySelector(".panel-count")?.textContent).toBe(
      "4 blocked slots",
    );

    const mondayHeader = query<HTMLButtonElement>(
      '.grid-day[data-block-day="M"]',
    );
    await fireEvent.click(mondayHeader);
    expect(document.querySelector(".panel-count")?.textContent).toBe(
      "48 blocked slots",
    );
    await fireEvent.click(mondayHeader);
    expect(document.querySelector(".panel-count")?.textContent).toBe(
      "None blocked",
    );

    const start = query<HTMLSelectElement>('select[data-block-start="T"]');
    const end = query<HTMLSelectElement>('select[data-block-end="T"]');
    await fireEvent.change(start, { target: { value: "600" } });
    await fireEvent.change(end, { target: { value: "720" } });
    await fireEvent.click(
      query<HTMLButtonElement>('button[data-block-apply="T"]'),
    );
    expect(document.querySelector(".panel-count")?.textContent).toBe(
      "8 blocked slots",
    );
    expect(document.querySelector(".blocked-chip")).toBeNull();
    expect(document.querySelector("[data-blocked-chip]")).toBeNull();

    const clear = screen.getByRole("button", { name: "Clear Blocked Slots" });
    await fireEvent.click(clear);
    expect(document.querySelector(".panel-count")?.textContent).toBe(
      "None blocked",
    );
    expect(clear.hasAttribute("disabled")).toBe(true);
  });

  test("updates the day start/end selects in realtime from grid selections", async () => {
    await openCreateModal();
    const mondayStart = query<HTMLSelectElement>(
      'select[data-block-start="M"]',
    );
    const mondayEnd = query<HTMLSelectElement>('select[data-block-end="M"]');
    const tuesdayStart = query<HTMLSelectElement>(
      'select[data-block-start="T"]',
    );
    const tuesdayEnd = query<HTMLSelectElement>('select[data-block-end="T"]');
    expect(mondayStart.value).toBe("");
    expect(mondayEnd.value).toBe("");
    expect(mondayStart.options[0].textContent).toBe("--:--");
    expect(mondayEnd.options[0].textContent).toBe("--:--");
    expect(
      query<HTMLButtonElement>('button[data-block-apply="M"]'),
    ).toBeDisabled();

    // Stage a Tuesday range; picking a start fills a default one-hour end.
    await fireEvent.change(tuesdayStart, { target: { value: "600" } });
    expect(tuesdayEnd.value).toBe("660");
    await fireEvent.change(tuesdayEnd, { target: { value: "720" } });
    expect(tuesdayStart.value).toBe("600");
    expect(
      query<HTMLButtonElement>('button[data-block-apply="T"]'),
    ).not.toBeDisabled();

    // 3-4 PM and 5-6 PM cells on Monday span 3:00 PM-6:00 PM.
    await fireEvent.click(query('.grid-cell[data-day="M"][data-minute="900"]'));
    await fireEvent.click(
      query('.grid-cell[data-day="M"][data-minute="1020"]'),
    );
    expect(mondayStart.value).toBe("900");
    expect(mondayEnd.value).toBe("1080");
    expect(tuesdayStart.value).toBe("600");
    expect(tuesdayEnd.value).toBe("720");

    // Add Monday 6-7 PM and the end select follows to 7:00 PM immediately.
    await fireEvent.click(
      query('.grid-cell[data-day="M"][data-minute="1080"]'),
    );
    expect(mondayStart.value).toBe("900");
    expect(mondayEnd.value).toBe("1140");

    // A full Monday day block spans 7:00 AM-7:00 PM.
    await fireEvent.click(query('.grid-day[data-block-day="M"]'));
    expect(mondayStart.value).toBe("420");
    expect(mondayEnd.value).toBe("1140");

    // Clear resets unblocked days to the --:-- placeholder.
    await fireEvent.click(
      screen.getByRole("button", { name: "Clear Blocked Slots" }),
    );
    expect(mondayStart.value).toBe("");
    expect(mondayEnd.value).toBe("");
    expect(tuesdayStart.value).toBe("");
    expect(tuesdayEnd.value).toBe("");
    expect(
      query<HTMLButtonElement>('button[data-block-apply="M"]'),
    ).toBeDisabled();
  });

  test("generates a new randomized plan tab using the selected blocked slots", async () => {
    const ongenerated = await openCreateModal();
    const firstCell = query<HTMLButtonElement>('.grid-cell[data-minute="420"]');
    await fireEvent.click(firstCell);
    await fireEvent.click(screen.getByRole("button", { name: "New plan tab" }));

    await vi.waitFor(() =>
      expect(plannerStore.activePlan?.sections).toHaveLength(1),
    );
    expect(getSchedulerClasses).toHaveBeenCalledWith(1262);
    expect(generateRandomizedSchedule).toHaveBeenCalledWith(
      expect.objectContaining({
        termId: 1262,
        programCode: "BSCS",
        yearKey: "1-1",
        customCodes: [],
        blockedSlots: ["M-07:00", "M-07:15", "M-07:30", "M-07:45"],
      }),
    );
    expect(plannerStore.plans).toHaveLength(1);
    expect(plannerStore.activePlan?.label).toBe("1st Year — 1st Sem");
    expect(plannerStore.activePlan?.sections).toEqual([generatedSection]);
    expect(ongenerated).toHaveBeenCalledWith({
      label: "1st Year — 1st Sem",
      sections: [generatedSection],
    });
    expect(toastStore.message).toBe("Schedule created");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  test("replaces the active plan without creating another tab", async () => {
    plannerStore.addOffering([row({ id: 7, roomCode: "OLD ROOM" })]);
    const original = plannerStore.activePlan;
    expect(original).toBeTruthy();
    if (!original) return;
    await openCreateModal();
    await fireEvent.click(
      screen.getByRole("button", { name: "Replace this tab" }),
    );

    await vi.waitFor(() =>
      expect(plannerStore.activePlan?.sections).toEqual([generatedSection]),
    );
    expect(plannerStore.plans).toHaveLength(1);
    expect(plannerStore.activePlan?.id).toBe(original.id);
    expect(plannerStore.activePlan?.label).toBe("Untitled Plan 1");
  });

  test("passes custom schedule subjects to the generator", async () => {
    vi.mocked(generateRandomizedSchedule).mockResolvedValue({
      ...generatedResult,
      entry: {
        ...generatedResult.entry,
        key: "__custom__",
        label: "Your own schedule",
      },
    });
    await openCreateModal({
      programCode: "",
      yearKey: "__custom__",
      customCodes: ["CMSC 12"],
      scopeLabel: "Your own schedule (1 subject)",
    });
    await fireEvent.click(screen.getByRole("button", { name: "New plan tab" }));
    await vi.waitFor(() =>
      expect(generateRandomizedSchedule).toHaveBeenCalledWith(
        expect.objectContaining({
          programCode: "",
          yearKey: "__custom__",
          customCodes: ["CMSC 12"],
        }),
      ),
    );
    expect(plannerStore.activePlan?.label).toBe("Your own schedule");
  });

  test("shows an error and keeps the modal open when generation fails", async () => {
    vi.mocked(generateRandomizedSchedule).mockResolvedValue({
      ok: false,
      message: "AMIS has no live section for any GE elective this term.",
    });
    await openCreateModal();
    await fireEvent.click(screen.getByRole("button", { name: "New plan tab" }));
    expect(
      await screen.findByText(
        "AMIS has no live section for any GE elective this term.",
      ),
    ).toBeTruthy();
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(plannerStore.plans).toHaveLength(0);
  });

  test("shows a flowing loading bar and marks only the clicked action as generating", async () => {
    let resolveRows!: (rows: ClassMapValue[]) => void;
    vi.mocked(getSchedulerClasses).mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveRows = resolve;
        }),
    );
    await openCreateModal();
    await fireEvent.click(
      screen.getByRole("button", { name: "Replace this tab" }),
    );

    const loading = query<HTMLElement>(".create-status--loading");
    expect(loading.getAttribute("role")).toBe("status");
    expect(loading.getAttribute("aria-busy")).toBe("true");
    expect(
      loading.querySelector(".create-status__label")?.textContent,
    ).toContain("Generating schedule");
    expect(
      loading.querySelector(".create-status__time")?.textContent,
    ).toContain("~2s");
    expect(loading.querySelector(".create-status__track")).toBeTruthy();
    expect(loading.querySelector(".create-status__bar")).toBeTruthy();
    expect(
      loading
        .querySelector('[role="progressbar"]')
        ?.getAttribute("aria-valuemax"),
    ).toBe("100");
    expect(
      loading.querySelector('[data-gradesim-planner-loader-tip="true"]')
        ?.textContent,
    ).toContain("AMIS tip:");
    expect(screen.getByRole("button", { name: "Generating…" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "New plan tab" })).toBeDisabled();
    expect(
      screen.queryByRole("button", { name: "Replace this tab" }),
    ).toBeNull();

    resolveRows([row({})]);
    await vi.waitFor(() =>
      expect(plannerStore.activePlan?.sections).toHaveLength(1),
    );
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  test("cancels a pending generation and ignores late results", async () => {
    let resolveRows!: (rows: ClassMapValue[]) => void;
    vi.mocked(getSchedulerClasses).mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveRows = resolve;
        }),
    );
    await openCreateModal();
    await fireEvent.click(screen.getByRole("button", { name: "New plan tab" }));
    await fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).toBeNull();

    resolveRows([row({})]);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(plannerStore.activePlan).toBeNull();
    expect(plannerStore.plans).toHaveLength(0);
  });
});
