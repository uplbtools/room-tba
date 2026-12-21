import { describe, expect, it } from "bun:test";
import {
  changedCourses,
  memberView,
  type ClassRow,
  type GroupMemberRow,
} from "./group-view.js";

const classes = new Map<string, ClassRow>([
  [
    "CMSC 21::T::LEC",
    {
      courseCode: "CMSC 21",
      section: "T",
      type: "LEC",
      schedule: ["TTh 10:00AM-11:30AM"],
      roomCode: "PS C-203",
    },
  ],
  [
    "MATH 27::V1::LEC",
    {
      courseCode: "MATH 27",
      section: "V1",
      type: "LEC",
      schedule: ["MWF 01:00PM-02:00PM"],
      roomCode: "MB 201",
    },
  ],
]);

const member = (over: Partial<GroupMemberRow>): GroupMemberRow => ({
  id: 1,
  name: "Bea",
  isOwner: false,
  showClasses: false,
  refs: [
    ["CMSC 21", "T", "LEC"],
    ["MATH 27", "V1", "LEC"],
    ["GONE 1", "A", "LEC"],
  ],
  changedAt: "2026-12-10T10:00:00",
  changed: "MATH 27",
  updatedAt: "2026-12-10T10:00:00.000Z",
  ...over,
});

describe("memberView", () => {
  it("sends only day, start and end for a busy-only member", () => {
    const view = memberView(member({}), classes);
    const json = JSON.stringify(view);
    expect(view.blocks).toHaveLength(5);
    for (const block of view.blocks) {
      expect(Object.keys(block).sort()).toEqual([
        "dayIndex",
        "endMin",
        "startMin",
      ]);
    }
    for (const secret of ["CMSC", "MATH", "PS C-203", "MB 201", "LEC"]) {
      expect(json).not.toContain(secret);
    }
    expect(view.changed).toBeNull();
  });

  it("adds course and room for a member who shows classes", () => {
    const view = memberView(member({ showClasses: true }), classes);
    expect(view.blocks[0]).toMatchObject({
      courseCode: "CMSC 21",
      roomCode: "PS C-203",
    });
    expect(view.changed).toBe("MATH 27");
  });

  it("counts a section AMIS dropped as stale, not busy", () => {
    expect(memberView(member({}), classes).stale).toBe(1);
  });
});

describe("changedCourses", () => {
  it("names courses added or dropped", () => {
    expect(
      changedCourses(
        [["CMSC 21", "T", "LEC"]],
        [
          ["CMSC 21", "T", "LEC"],
          ["MATH 27", "V1", "LEC"],
        ],
      ),
    ).toBe("MATH 27");
    expect(
      changedCourses([["CMSC 21", "T", "LEC"]], [["CMSC 21", "U", "LEC"]]),
    ).toBe("CMSC 21");
    expect(
      changedCourses([["CMSC 21", "T", "LEC"]], [["CMSC 21", "T", "LEC"]]),
    ).toBeNull();
  });
});
