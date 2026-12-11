import { render, screen } from "@testing-library/svelte";
import { describe, expect, test } from "vitest";
import Classes from "./Classes.svelte";
import { mountAtWidth } from "@test/layout-assertions";
import type { ClassMapValue } from "@lib/types";

const roomlessClass: ClassMapValue = {
  id: 1,
  termId: 1252,
  roomId: null,
  courseCode: "CMSC 199",
  roomCode: null,
  section: "A",
  type: "THE",
  schedule: [],
  directions: null,
  courseTitle: "Undergraduate Thesis",
};

const tbaLecture: ClassMapValue = {
  id: 2,
  termId: 1252,
  roomId: null,
  courseCode: "CMSC 128",
  roomCode: null,
  section: "B",
  type: "LEC",
  schedule: ["TTh 10:00AM-11:00AM"],
  directions: null,
  courseTitle: "Software Engineering",
};

const nstpClass = (
  section: string,
  id: number,
  courseCode = "NSTP 1",
): ClassMapValue => ({
  ...tbaLecture,
  id,
  courseCode,
  section,
  type: "LEC",
  courseTitle: "National Service Training Program",
});

describe("Classes", () => {
  test("labels NSTP components from the section code", () => {
    mountAtWidth(320);
    render(Classes, {
      classes: [
        nstpClass("ASC3", 3),
        nstpClass("ASL7", 4),
        nstpClass("RO1A", 5),
        nstpClass("FLR2", 6, "NSTP 2"),
        nstpClass("EN4", 7),
        { ...tbaLecture, id: 8, section: "C1" },
      ],
    });

    expect(screen.getByText("CWTS")).toBeVisible();
    expect(screen.getAllByText("LTS")).toHaveLength(2);
    expect(screen.getByText("ROTC")).toBeVisible();
    expect(screen.getByText("Component unclear")).toBeVisible();
    expect(screen.queryAllByText("Component unclear")).toHaveLength(1);
    expect(
      screen
        .getByRole("region", { name: "CMSC 128 section C1" })
        .querySelector(".class-offering__component"),
    ).toBeNull();
  });

  test("labels thesis sections as not needing a room at 320px", () => {
    mountAtWidth(320);
    render(Classes, { classes: [roomlessClass] });

    expect(screen.getByText("Thesis")).toBeVisible();
    expect(screen.getByText(/no room needed/)).toBeVisible();
    expect(screen.queryByText(/No assigned room/)).toBeNull();
    expect(screen.queryByRole("button", { name: "Open room" })).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Know where this class is?" }),
    ).toBeNull();
  });

  test("shows a room guess and the suggest action for a TBA lecture", () => {
    mountAtWidth(320);
    render(Classes, {
      classes: [
        {
          ...tbaLecture,
          probableLocation: { source: "past-room", roomCode: "BS C-125" },
        },
      ],
    });

    expect(screen.getByText(/No assigned room/)).toBeVisible();
    expect(
      screen.getByText("Not in AMIS yet. Last held in BS C-125."),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Know where this class is?" }),
    ).toBeVisible();
  });

  test("renders the probable-location hint for a Room TBA section (#846)", () => {
    mountAtWidth(320);
    render(Classes, {
      classes: [
        {
          ...tbaLecture,
          probableLocation: {
            source: "department",
            deptName: "Institute of Computer Science",
            collegeCode: "CAS",
            orgName: "Institute of Computer Science (ICS)",
          },
        },
      ],
    });

    expect(
      screen.getByText(
        "Not in AMIS yet. Offered by Institute of Computer Science (CAS).",
      ),
    ).toBeVisible();
    expect(
      screen.getByRole("button", {
        name: "Show probable location of CMSC 128 B on the map",
      }),
    ).toBeVisible();
  });

  test("hedges with the modal building for history-sourced hints (#846)", () => {
    mountAtWidth(320);
    render(Classes, {
      classes: [
        {
          ...tbaLecture,
          probableLocation: {
            source: "course-history",
            collegeCode: "CAS",
            buildingId: 7,
            buildingName: "Physical Sciences Building",
          },
        },
      ],
    });

    expect(
      screen.getByText(
        "Not in AMIS yet. Usually meets around Physical Sciences Building.",
      ),
    ).toBeVisible();
    // No decoded department: no "Offered by" line.
    expect(screen.queryByText(/Offered by/)).toBeNull();
  });

  test("shows no hint or pin for assigned sections and hint-less rows", () => {
    mountAtWidth(320);
    render(Classes, {
      classes: [
        { ...tbaLecture, id: 3, roomId: 9, roomCode: "ICS MH3" },
        roomlessClass,
      ],
    });

    expect(screen.queryByText(/Not in AMIS yet/)).toBeNull();
    expect(
      screen.queryByRole("button", { name: /Show probable location/ }),
    ).toBeNull();
  });
});
