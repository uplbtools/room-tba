import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/svelte";
import { beforeEach, describe, expect, test, vi } from "vitest";
import PlannerCourseSearch from "./PlannerCourseSearch.svelte";
import { fetchAllClasses, fetchClassPage } from "@lib/classes-api";
import { plannerStore, termStore } from "@lib/store.svelte";
import type { ClassMapValue } from "@lib/types";

vi.mock("@lib/classes-api", () => ({
  fetchClassPage: vi.fn(),
  fetchAllClasses: vi.fn(async () => ({
    rows: [],
    nextCursor: null,
    hasMore: false,
  })),
}));
vi.mock("@lib/planner/scheduler-classes", () => ({
  getSchedulerClasses: vi.fn(async () => []),
}));
vi.mock("@lib/planner/gradesim-engine", () => ({
  loadGradeSimPlannerEngine: vi.fn(async () => {}),
  getGradeSimPrograms: vi.fn(() => [
    { code: "BSCS", name: "BS Computer Science" },
    { code: "BSAB", name: "BS Agribusiness Management and Entrepreneurship" },
  ]),
  getProgramGroups: vi.fn((code: string) =>
    code === "BSCS"
      ? [
          {
            key: "1-1",
            year: 1,
            sem: "1",
            label: "1st Year — 1st Sem",
            codes: ["CMSC 12", "MATH 27", "GE"],
          },
          {
            key: "1-2",
            year: 1,
            sem: "2",
            label: "1st Year — 2nd Sem",
            codes: ["CMSC 21", "STS 1"],
          },
        ]
      : [],
  ),
  getCatalogTitle: vi.fn((code: string) =>
    code === "CMSC 12" ? "Foundations of Computer Science" : "",
  ),
  getCatalogSubjects: vi.fn(() => [
    { code: "CMSC 12", title: "Foundations of Computer Science" },
    { code: "CMSC 100", title: "Object-Oriented Programming" },
    { code: "CMSC 128", title: "Software Engineering" },
    { code: "MATH 27", title: "Analytic Geometry and Calculus II" },
  ]),
  filterCatalogSubjects: vi.fn(
    (subjects: { code: string; title: string }[], query: string) => {
      const needle = query
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, "");
      if (!needle) return [];
      return subjects
        .filter(
          (subject) =>
            subject.code.replace(/[^A-Z0-9]/g, "").includes(needle) ||
            subject.title.toUpperCase().includes(query.trim().toUpperCase()),
        )
        .slice(0, 8);
    },
  ),
}));

const rows: ClassMapValue[] = [
  {
    id: 1,
    courseCode: "CMSC 12",
    section: "G",
    type: "LEC",
    schedule: ["WF 04:00PM-05:00PM"],
    roomCode: "EAA LH",
    directions: null,
    courseTitle: "Foundations of Computer Science",
    instructorInitials: "JPDC",
    roomId: 1,
    termId: 1253,
  },
  {
    id: 2,
    courseCode: "CMSC 12",
    section: "G-1L",
    type: "LAB",
    schedule: ["F 01:00PM-04:00PM"],
    roomCode: "ICS PC2",
    directions: null,
    courseTitle: "Foundations of Computer Science",
    roomId: 1,
    termId: 1253,
  },
  {
    id: 3,
    courseCode: "CMSC 12",
    section: "G-5L",
    type: "LAB",
    schedule: ["TH 07:00AM-10:00AM"],
    roomCode: "ICS PC2",
    directions: null,
    courseTitle: "Foundations of Computer Science",
    roomId: 1,
    termId: 1253,
  },
];

async function renderSearch() {
  render(PlannerCourseSearch);
  const select = await screen.findByLabelText("Your program");
  await vi.waitFor(() =>
    expect(
      within(select).getByRole("option", { name: "BS Computer Science" }),
    ).toBeTruthy(),
  );
  return select as HTMLSelectElement;
}

beforeEach(() => {
  localStorage.clear();
  termStore.activeTermId = 1253;
  plannerStore.plans = [];
  plannerStore.activePlanIdByTerm = {};
  vi.clearAllMocks();
  vi.mocked(fetchClassPage).mockReset().mockResolvedValue({
    rows,
    nextCursor: null,
    hasMore: false,
  });
  vi.mocked(fetchAllClasses).mockResolvedValue({
    rows,
    nextCursor: null,
    hasMore: false,
  });
  vi.mocked(fetchAllClasses).mockClear();
});

describe("PlannerCourseSearch", () => {
  test("renders the GradeSim sidebar format in order with the emphasized custom schedule option", async () => {
    const program = await renderSearch();
    const search = screen.getByPlaceholderText(
      /Search courses/,
    ) as HTMLInputElement;
    const curriculum = screen.getByLabelText(
      "Curriculum year and semester",
    ) as HTMLSelectElement;
    const create = screen.getByRole("button", { name: "Create a Schedule" });
    const display = screen.getByRole("button", {
      name: "Display All Subjects",
    });
    const browse = screen.getByRole("button", { name: "Browse all courses" });

    const elements = [search, program, curriculum, create, display, browse];
    for (let index = 0; index < elements.length - 1; index++) {
      expect(
        elements[index].compareDocumentPosition(elements[index + 1]) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    }

    const custom = [...curriculum.options].find(
      (option) => option.value === "__custom__",
    );
    expect(custom?.textContent).toContain("Add your own schedule");
    expect(custom?.getAttribute("style")).toContain("#1d4ed8");
    expect(create).toBeDisabled();
    expect(display).toBeDisabled();
  });

  test("picking a program fills the curriculum and Display All Subjects toggles the subject chips", async () => {
    const program = await renderSearch();
    await fireEvent.change(program, { target: { value: "BSCS" } });
    expect(localStorage.getItem("rtba-planner-program")).toBe('"BSCS"');

    const curriculum = screen.getByLabelText(
      "Curriculum year and semester",
    ) as HTMLSelectElement;
    await waitFor(() =>
      expect([...curriculum.options].map((option) => option.value)).toContain(
        "1-1",
      ),
    );
    expect(curriculum.value).toBe("1-1");
    const chips = document.querySelector(".curriculum-codes") as HTMLElement;
    expect(
      within(chips).getByRole("button", { name: "CMSC 12" }),
    ).toBeVisible();
    expect(
      within(chips).getByRole("button", { name: "MATH 27" }),
    ).toBeVisible();
    expect(within(chips).getByText("GE Elective")).toBeVisible();
    expect(within(chips).queryByRole("button", { name: "CMSC 21" })).toBeNull();

    const display = screen.getByRole("button", {
      name: "Display All Subjects",
    });
    await fireEvent.click(display);
    expect(
      screen.getByRole("button", { name: "Show Year Subjects" }),
    ).toBeVisible();
    expect(
      within(chips).getByRole("button", { name: "CMSC 21" }),
    ).toBeVisible();
    expect(within(chips).getByRole("button", { name: "STS 1" })).toBeVisible();

    await fireEvent.click(
      screen.getByRole("button", { name: "Show Year Subjects" }),
    );
    expect(within(chips).queryByRole("button", { name: "CMSC 21" })).toBeNull();
  });

  test("clicking a curriculum subject chip adds a fitting offering to the plan", async () => {
    const program = await renderSearch();
    await fireEvent.change(program, { target: { value: "BSCS" } });
    const chips = document.querySelector(".curriculum-codes") as HTMLElement;
    await fireEvent.click(
      within(chips).getByRole("button", { name: "CMSC 12" }),
    );

    await vi.waitFor(() =>
      expect(
        plannerStore.activePlan?.sections.some(
          (s) => s.courseCode === "CMSC 12",
        ),
      ).toBe(true),
    );
    expect(plannerStore.activePlan?.sections.map((s) => s.courseCode)).toEqual(
      expect.arrayContaining(["CMSC 12"]),
    );
    expect(document.querySelector(".curriculum-status")?.textContent).toContain(
      "Added CMSC 12",
    );
    expect(fetchAllClasses).toHaveBeenCalledWith({
      termId: 1253,
      courseCodePrefix: "CMSC 12",
    });
  });

  test("explains a missing exact match and offers the term picker", async () => {
    const program = await renderSearch();
    await fireEvent.change(program, { target: { value: "BSCS" } });
    vi.mocked(fetchAllClasses).mockResolvedValueOnce({
      rows: [
        { ...rows[0], courseCode: "CMSC 128" },
        { ...rows[0], termId: 1262 },
      ],
      nextCursor: null,
      hasMore: false,
    });
    await fireEvent.click(screen.getByRole("button", { name: "CMSC 12" }));
    expect(
      await screen.findByText(/lists no CMSC 12 sections for term 1253/),
    ).toBeVisible();
    const showPicker = vi.fn();
    window.addEventListener("room-tba:open-term-picker", showPicker, {
      once: true,
    });
    await fireEvent.click(
      screen.getByRole("button", { name: "Choose another term" }),
    );
    expect(showPicker).toHaveBeenCalledOnce();
    expect(plannerStore.plans).toHaveLength(0);
    termStore.activeTermId = 1252;
    await waitFor(() => expect(screen.queryByText(/lists no CMSC/)).toBeNull());
  });

  test("discards an in-flight section lookup after a term change", async () => {
    const program = await renderSearch();
    await fireEvent.change(program, { target: { value: "BSCS" } });
    const pending =
      Promise.withResolvers<Awaited<ReturnType<typeof fetchAllClasses>>>();
    vi.mocked(fetchAllClasses).mockReturnValueOnce(pending.promise);
    await fireEvent.click(screen.getByRole("button", { name: "CMSC 12" }));
    termStore.activeTermId = 1252;
    pending.resolve({ rows, nextCursor: null, hasMore: false });
    await pending.promise;
    await vi.waitFor(() =>
      expect(screen.queryByText(/Curriculum changed/)).toBeNull(),
    );
    expect(plannerStore.plans).toHaveLength(0);
    expect(screen.queryByText(/Added CMSC/)).toBeNull();
  });

  test("custom POSC 10 never silently adds POSC 100", async () => {
    const program = await renderSearch();
    await fireEvent.change(program, { target: { value: "BSCS" } });
    await fireEvent.change(
      screen.getByLabelText("Curriculum year and semester"),
      {
        target: { value: "__custom__" },
      },
    );
    vi.mocked(fetchAllClasses).mockResolvedValueOnce({
      rows: [{ ...rows[0], courseCode: "POSC 100" }],
      nextCursor: null,
      hasMore: false,
    });
    await fireEvent.input(screen.getByPlaceholderText(/Add subject 1/), {
      target: { value: "posc10" },
    });
    await fireEvent.click(screen.getByRole("button", { name: "Add" }));
    expect(await screen.findByText(/lists no POSC 10 sections/)).toBeVisible();
    expect(screen.getByText(/No subjects yet/)).toBeVisible();
  });

  test("typing in the custom subject input shows nearby catalog suggestions and picks one", async () => {
    const program = await renderSearch();
    await fireEvent.change(program, { target: { value: "BSCS" } });
    const curriculum = screen.getByLabelText(
      "Curriculum year and semester",
    ) as HTMLSelectElement;
    await fireEvent.change(curriculum, { target: { value: "__custom__" } });
    const custom = document.querySelector(
      '[data-gradesim-custom="true"]',
    ) as HTMLElement;
    const input = within(custom).getByPlaceholderText(
      /Add subject 1/,
    ) as HTMLInputElement;
    expect(input).toHaveAttribute("role", "combobox");
    expect(input).toHaveAttribute("aria-expanded", "false");

    await fireEvent.input(input, { target: { value: "cmsc" } });
    const listbox = within(custom).getByRole("listbox", {
      name: "Subject suggestions",
    });
    expect(listbox).toBeVisible();
    expect(input).toHaveAttribute("aria-expanded", "true");
    expect(
      within(listbox).getByRole("option", { name: /CMSC 100/ }),
    ).toBeVisible();
    expect(
      within(listbox).queryByRole("option", { name: /MATH 27/ }),
    ).toBeNull();

    await fireEvent.keyDown(input, { key: "ArrowDown" });
    const options = within(listbox).getAllByRole("option");
    expect(options[0]).toHaveAttribute("aria-selected", "true");
    await fireEvent.keyDown(input, { key: "Enter" });
    expect(input.value).toBe("CMSC 12");
    expect(within(custom).queryByRole("listbox")).toBeNull();

    await fireEvent.input(input, { target: { value: "cmsc10" } });
    await fireEvent.click(
      within(custom).getByRole("option", { name: /CMSC 100/ }),
    );
    expect(input.value).toBe("CMSC 100");
    expect(within(custom).queryByRole("listbox")).toBeNull();
  });

  test("Add your own schedule opens the custom editor, adds and removes subjects", async () => {
    const program = await renderSearch();
    await fireEvent.change(program, { target: { value: "BSCS" } });
    const curriculum = screen.getByLabelText(
      "Curriculum year and semester",
    ) as HTMLSelectElement;
    await waitFor(() => expect(curriculum.value).toBe("1-1"));
    await fireEvent.change(curriculum, { target: { value: "__custom__" } });
    const custom = document.querySelector(
      '[data-gradesim-custom="true"]',
    ) as HTMLElement;
    expect(custom).toBeTruthy();
    expect(within(custom).getByText("Add your own schedule")).toBeVisible();
    expect(within(custom).getByText(/No subjects yet/)).toBeVisible();
    const create = screen.getByRole("button", { name: "Create a Schedule" });
    expect(create).toBeDisabled();

    const input = within(custom).getByPlaceholderText(
      /Add subject 1/,
    ) as HTMLInputElement;
    await fireEvent.input(input, { target: { value: "cmsc12" } });
    await fireEvent.click(within(custom).getByRole("button", { name: "Add" }));
    await within(custom).findByText("Input 1");
    expect(within(custom).getByText("CMSC 12")).toBeVisible();
    expect(
      within(custom).getByText("Foundations of Computer Science"),
    ).toBeVisible();
    expect(input.value).toBe("");
    expect(create).not.toBeDisabled();

    await fireEvent.click(
      within(custom).getByRole("button", { name: "Remove CMSC 12" }),
    );
    expect(within(custom).queryByText("Input 1")).toBeNull();
    expect(create).toBeDisabled();
  });

  test("Create a Schedule opens the preference modal for the chosen curriculum", async () => {
    const program = await renderSearch();
    await fireEvent.change(program, { target: { value: "BSCS" } });
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Create a Schedule" }),
      ).not.toBeDisabled(),
    );
    await fireEvent.click(
      screen.getByRole("button", { name: "Create a Schedule" }),
    );
    expect(await screen.findByRole("dialog")).toBeTruthy();
    expect(screen.getByText("Create a schedule")).toBeVisible();
    expect(
      screen.getByText(/BS Computer Science — 1st Year — 1st Sem/),
    ).toBeVisible();
  });

  test("browsing loads the selected term in pages and preserves results on retry", async () => {
    vi.mocked(fetchClassPage)
      .mockResolvedValueOnce({ rows, nextCursor: "page-2", hasMore: true })
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce({
        rows: [{ ...rows[0], id: 4, courseCode: "MATH 27" }],
        nextCursor: null,
        hasMore: false,
      });
    await renderSearch();
    expect(fetchClassPage).not.toHaveBeenCalled();
    await fireEvent.click(
      screen.getByRole("button", { name: "Browse all courses" }),
    );
    const list = within(document.getElementById("planner-course-results")!);
    expect(await list.findByText("CMSC 12")).toBeVisible();
    await fireEvent.click(screen.getByRole("button", { name: "Show more" }));
    expect(list.getByText("CMSC 12")).toBeVisible();
    await fireEvent.click(await screen.findByRole("button", { name: "Retry" }));
    expect(await list.findByText("MATH 27")).toBeVisible();
    expect(fetchClassPage).toHaveBeenLastCalledWith({
      termId: 1253,
      limit: 100,
      cursor: "page-2",
    });
    expect(screen.queryByRole("button", { name: "Show more" })).toBeNull();
    await fireEvent.click(
      screen.getByRole("button", { name: "Back to search" }),
    );
    expect(document.getElementById("planner-course-results")).toBeNull();
  });

  test("ignores a late browse page after switching terms", async () => {
    const pending =
      Promise.withResolvers<Awaited<ReturnType<typeof fetchClassPage>>>();
    vi.mocked(fetchClassPage)
      .mockReturnValueOnce(pending.promise)
      .mockResolvedValueOnce({
        rows: [{ ...rows[0], termId: 1252, courseCode: "MATH 27" }],
        nextCursor: null,
        hasMore: false,
      });
    await renderSearch();
    await fireEvent.click(
      screen.getByRole("button", { name: "Browse all courses" }),
    );
    termStore.activeTermId = 1252;
    expect(await screen.findByText("MATH 27")).toBeVisible();
    pending.resolve({ rows, nextCursor: null, hasMore: false });
    await pending.promise;
    expect(screen.queryByText("CMSC 12")).toBeNull();
    expect(screen.getByText("MATH 27")).toBeVisible();
  });

  test("program-wide course chips search without changing the plan", async () => {
    const program = await renderSearch();
    await fireEvent.change(program, { target: { value: "BSCS" } });
    await fireEvent.click(
      screen.getByRole("button", { name: "Display All Subjects" }),
    );
    await fireEvent.click(screen.getByRole("button", { name: "CMSC 12" }));
    expect(screen.getByPlaceholderText(/Search courses/)).toHaveValue(
      "CMSC 12",
    );
    expect(
      await screen.findByRole("button", { name: /CMSC 12.*Foundations/ }),
    ).toBeVisible();
    expect(plannerStore.plans).toHaveLength(0);
  });

  test("Browse all courses clears and focuses the search box", async () => {
    await renderSearch();
    const input = screen.getByPlaceholderText(
      /Search courses/,
    ) as HTMLInputElement;
    await fireEvent.input(input, { target: { value: "CMSC 12" } });
    await fireEvent.click(
      screen.getByRole("button", { name: "Browse all courses" }),
    );
    expect(input.value).toBe("");
    expect(document.activeElement).toBe(input);
  });

  test("starts with a search hint and chips for courses in the plan", async () => {
    plannerStore.addOffering([rows[0]]);
    await renderSearch();
    expect(screen.getByText(/Type a course code/)).toBeVisible();
    const chips = screen.getByLabelText("Courses in this plan") as HTMLElement;
    await fireEvent.click(
      within(chips).getByRole("button", { name: "CMSC 12" }),
    );
    expect(
      await screen.findByRole("button", { name: /CMSC 12.*sections?/ }),
    ).toBeVisible();
  });

  test("finds a course by code and adds an offering to the plan", async () => {
    await renderSearch();
    await fireEvent.input(screen.getByPlaceholderText(/Search courses/), {
      target: { value: "CMSC 12" },
    });
    const courseButton = await screen.findByRole("button", {
      name: /CMSC 12/,
    });
    expect(courseButton).toBeVisible();
    expect(courseButton.textContent?.replace(/\s+/g, " ")).toContain(
      "2 sections",
    );

    await fireEvent.click(courseButton);
    const addButton = (
      await screen.findAllByRole("button", { name: "Add" })
    )[0];
    await fireEvent.click(addButton);

    await waitFor(() => {
      expect(plannerStore.activePlan?.sections).toHaveLength(2);
    });
    expect(plannerStore.activePlan?.label).toBe("Untitled Plan 1");
    const added = await screen.findByRole("button", {
      name: /^Remove CMSC 12 \S+ from plan$/,
    });
    expect(added).toHaveTextContent("✓ Added");
    expect(added).toHaveAttribute("aria-pressed", "true");
    expect(screen.getAllByText(/Lec WF 4–5 PM/)[0]).toBeVisible();
  });

  test("shows generated subjects in the custom-style editor without the old preview list", async () => {
    localStorage.setItem("rtba-planner-program", JSON.stringify("BSCS"));
    localStorage.setItem("rtba-planner-curriculum", JSON.stringify("1-1"));
    localStorage.setItem(
      "rtba-planner-generated-schedule",
      JSON.stringify({
        termId: 1253,
        label: "1st Year — 1st Sem",
        sections: [
          {
            courseCode: "CMSC 12",
            section: "G",
            type: "LEC",
            schedule: ["WF 04:00PM-05:00PM"],
            roomCode: "EAA LH",
            courseTitle: "Foundations of Computer Science",
          },
          {
            courseCode: "CMSC 12",
            section: "G-1L",
            type: "LAB",
            schedule: ["F 01:00PM-04:00PM"],
            roomCode: "ICS PC2",
            courseTitle: "Foundations of Computer Science",
          },
        ],
      }),
    );
    plannerStore.addOffering([rows[0]]);
    await renderSearch();
    const curriculum = screen.getByLabelText(
      "Curriculum year and semester",
    ) as HTMLSelectElement;
    await waitFor(() => expect(curriculum.value).toBe("1-1"));
    const editor = document.querySelector(
      '[data-gradesim-custom="true"]',
    ) as HTMLElement;
    expect(editor).toBeTruthy();
    expect(within(editor).getByText("Generated schedule")).toBeVisible();
    expect(within(editor).getByText("1 subject")).toBeVisible();
    expect(within(editor).getByText("Input 1")).toBeVisible();
    expect(within(editor).getByText("CMSC 12")).toBeVisible();
    expect(document.querySelector(".curriculum-generated")).toBeNull();
    expect(curriculum.value).toBe("1-1");

    await fireEvent.click(
      within(editor).getByRole("button", { name: "Remove CMSC 12" }),
    );
    expect(curriculum.value).toBe("__custom__");
    expect(within(editor).getByText("Add your own schedule")).toBeVisible();
    expect(within(editor).queryByText("CMSC 12")).toBeNull();
    expect(document.querySelector(".curriculum-status")?.textContent).toContain(
      "Switched to your own schedule",
    );
    expect(
      plannerStore.activePlan?.sections.some((s) => s.courseCode === "CMSC 12"),
    ).toBe(false);
    await waitFor(() =>
      expect(
        JSON.parse(localStorage.getItem("rtba-planner-curriculum") ?? '""'),
      ).toBe("__custom__"),
    );
  });

  test("adding a subject to a generated schedule switches the dropdown to Add your own schedule", async () => {
    localStorage.setItem("rtba-planner-program", JSON.stringify("BSCS"));
    localStorage.setItem("rtba-planner-curriculum", JSON.stringify("1-1"));
    localStorage.setItem(
      "rtba-planner-generated-schedule",
      JSON.stringify({
        termId: 1253,
        label: "1st Year — 1st Sem",
        sections: [
          {
            courseCode: "MATH 27",
            section: "A",
            type: "LEC",
            schedule: ["M 07:00AM-08:00AM"],
            roomCode: "EAA LH",
            courseTitle: "Analytic Geometry and Calculus II",
          },
        ],
      }),
    );
    await renderSearch();
    const curriculum = screen.getByLabelText(
      "Curriculum year and semester",
    ) as HTMLSelectElement;
    await waitFor(() => expect(curriculum.value).toBe("1-1"));
    const editor = document.querySelector(
      '[data-gradesim-custom="true"]',
    ) as HTMLElement;
    expect(within(editor).getByText("Generated schedule")).toBeVisible();
    expect(within(editor).getByText("MATH 27")).toBeVisible();
    const input = within(editor).getByPlaceholderText(
      /Add subject 2/,
    ) as HTMLInputElement;
    await fireEvent.input(input, { target: { value: "cmsc12" } });
    await fireEvent.click(within(editor).getByRole("button", { name: "Add" }));
    await waitFor(() => expect(curriculum.value).toBe("__custom__"));
    expect(within(editor).getByText("Add your own schedule")).toBeVisible();
    expect(within(editor).getByText("MATH 27")).toBeVisible();
    expect(within(editor).getByText("CMSC 12")).toBeVisible();
    expect(within(editor).getByText("2 subjects")).toBeVisible();
    expect(localStorage.getItem("rtba-planner-generated-schedule")).toBeNull();
  });

  test("normalizes no-space queries and suggests the correct spelling for a typo", async () => {
    await renderSearch();
    const input = screen.getByPlaceholderText(
      /Search courses/,
    ) as HTMLInputElement;
    await fireEvent.input(input, { target: { value: "cmsc12" } });
    expect(
      await screen.findByRole("button", { name: /CMSC 12.*sections?/ }),
    ).toBeVisible();
    expect(fetchAllClasses).toHaveBeenCalledWith({
      termId: 1253,
      courseCodePrefix: "CMSC 12",
    });

    vi.mocked(fetchAllClasses).mockClear();
    await fireEvent.input(input, { target: { value: "CMCS 12" } });
    expect(
      await screen.findByRole("button", { name: /CMSC 12.*sections?/ }),
    ).toBeVisible();
    expect(fetchAllClasses).toHaveBeenCalledWith({
      termId: 1253,
      courseCodePrefix: "CMCS 12",
    });
  });

  test("arrow keys highlight and scroll a result, and Enter opens its sections", async () => {
    const scrollIntoView = vi.fn();
    const original = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = scrollIntoView;
    try {
      await renderSearch();
      const input = screen.getByPlaceholderText(
        /Search courses/,
      ) as HTMLInputElement;
      await fireEvent.input(input, { target: { value: "CMSC 12" } });
      const courseButton = await screen.findByRole("button", {
        name: /CMSC 12.*sections?/,
      });
      await fireEvent.keyDown(input, { key: "ArrowDown" });
      expect(courseButton).toHaveAttribute("data-active", "true");
      expect(scrollIntoView).toHaveBeenCalledWith({ block: "nearest" });

      await fireEvent.keyDown(input, { key: "Enter" });
      expect(courseButton).toHaveAttribute("aria-expanded", "true");
      expect(
        (await screen.findAllByRole("button", { name: "Add" })).length,
      ).toBeGreaterThan(0);
    } finally {
      Element.prototype.scrollIntoView = original;
    }
  });

  test("searches the same subject again after removing it from the plan", async () => {
    await renderSearch();
    const input = screen.getByPlaceholderText(
      /Search courses/,
    ) as HTMLInputElement;
    await fireEvent.input(input, { target: { value: "CMSC 12" } });
    const courseButton = await screen.findByRole("button", {
      name: /CMSC 12.*sections?/,
    });
    await fireEvent.click(courseButton);
    const add = (await screen.findAllByRole("button", { name: "Add" }))[0];
    await fireEvent.click(add);
    await waitFor(() =>
      expect(plannerStore.activePlan?.sections).toHaveLength(2),
    );

    await fireEvent.click(
      screen.getByRole("button", {
        name: /^Remove CMSC 12 \S+ from plan$/,
      }),
    );
    await waitFor(() =>
      expect(plannerStore.activePlan?.sections).toHaveLength(0),
    );

    await fireEvent.input(input, { target: { value: "" } });
    await fireEvent.input(input, { target: { value: "CMCS 12" } });
    const foundAgain = await screen.findByRole("button", {
      name: /CMSC 12.*sections?/,
    });
    await fireEvent.click(foundAgain);
    const addAgain = (await screen.findAllByRole("button", { name: "Add" }))[0];
    await fireEvent.click(addAgain);
    await waitFor(() =>
      expect(plannerStore.activePlan?.sections).toHaveLength(2),
    );
  });
});
