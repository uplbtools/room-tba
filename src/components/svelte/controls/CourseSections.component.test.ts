import { fireEvent, render, screen } from "@testing-library/svelte";
import { beforeEach, describe, expect, test, vi } from "vitest";
import CourseSections from "@ui/controls/CourseSections.svelte";
import { plannerStore, termStore } from "@lib/store.svelte";
import type { ClassMapValue } from "@lib/types";

const row = (
  id: number,
  section: string,
  type: string,
  schedule: string,
  roomCode: string | null = "EAA LH",
) =>
  ({
    id,
    courseCode: "CMSC 12",
    courseTitle: "Foundations of Computer Science",
    section,
    type,
    schedule: [schedule],
    roomCode,
    termId: 1262,
  }) as ClassMapValue;

const course = [
  row(1, "G", "LEC", "WF 04:00PM-05:00PM"),
  row(2, "G-1L", "LAB", "T 07:00AM-10:00AM"),
  row(3, "G-2L", "LAB", "W 10:00AM-01:00PM"),
  row(4, "G-3L", "LAB", "T 04:00PM-07:00PM"),
  row(5, "Y", "LEC", "TTh 04:00PM-05:00PM"),
];
const show = (classes: ClassMapValue[]) =>
  render(CourseSections, {
    props: { title: "CMSC 12", classes, onclose: vi.fn() },
  });

describe("CourseSections", () => {
  beforeEach(() => {
    plannerStore.plans = [];
    termStore.activeTermId = 1262;
  });

  test("lists lectures with their first labs", () => {
    show(course);
    expect(
      screen.getByText("Foundations of Computer Science. 2 lectures, 3 labs"),
    ).toBeTruthy();
    expect(screen.getByText("Wed, Fri 4:00–5:00 PM, EAA LH")).toBeTruthy();
    expect(screen.getByText("Wed 10:00 AM–1:00 PM, EAA LH")).toBeTruthy();
    expect(screen.queryByText("Lab G-3L")).toBeNull();
    expect(screen.getByRole("button", { name: "See all 3 labs" })).toBeTruthy();
  });

  test("open a lecture, pick a lab, add both to the plan", async () => {
    show(course);
    await fireEvent.click(
      screen.getByRole("button", { name: "Open CMSC 12 G" }),
    );
    await fireEvent.click(screen.getByRole("button", { name: "Choose G-2L" }));
    await fireEvent.click(
      screen.getByRole("button", { name: "Add G and G-2L to my plan" }),
    );
    expect([...plannerStore.addedKeys].sort()).toEqual([
      "CMSC 12::G",
      "CMSC 12::G-2L",
    ]);

    // Another lab replaces the first instead of adding a second.
    await fireEvent.click(screen.getByRole("button", { name: "Choose G-3L" }));
    await fireEvent.click(
      screen.getByRole("button", { name: "Add G and G-3L to my plan" }),
    );
    expect(plannerStore.addedKeys.has("CMSC 12::G-2L")).toBe(false);
    expect(plannerStore.addedKeys.has("CMSC 12::G-3L")).toBe(true);
  });

  test("a lone section with no room opens at once and asks for the room", () => {
    show([row(9, "EF", "LEC", "M 01:00PM-03:00PM", null)]);
    expect(screen.getByRole("heading", { name: "CMSC 12 EF" })).toBeTruthy();
    expect(screen.getByText("Room not assigned yet")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Suggest a room" })).toBeTruthy();
  });

  test("thesis sections say no room is needed", () => {
    show([row(10, "T", "THE", "TBA", null)]);
    expect(screen.getByText("Time TBA, No room needed")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Suggest a room" })).toBeNull();
  });
});
