import { describe, expect, it } from "bun:test";
import type { ClassOfferingGroup } from "@lib/class-offering-groups";
import type { GroupMemberView } from "./group-view.js";
import {
  bestWindows,
  dayCount,
  evaluateOfferingsForGroup,
  formatGroupSummary,
  formatOfferingShareText,
  freeCounts,
  sameClass,
  sharedCoursesToAlign,
} from "./friends.js";

describe("freeCounts and bestWindows", () => {
  const mon = (startMin: number, endMin: number) => ({
    dayIndex: 0,
    startMin,
    endMin,
  });
  const people = [[mon(8 * 60, 10 * 60)], [mon(9 * 60, 11 * 60)], []];

  it("counts who is free in each half hour", () => {
    const counts = freeCounts(people, 5);
    expect(counts[0][0]).toBe(3);
    expect(counts[0][2]).toBe(2);
    expect(counts[0][4]).toBe(1);
    expect(counts[0][6]).toBe(2);
    expect(counts[0][8]).toBe(3);
  });

  it("lists the longest all-free windows first", () => {
    const windows = bestWindows(freeCounts(people, 5), 3);
    expect(windows).toHaveLength(3);
    expect(windows[0]).toMatchObject({
      free: 3,
      startMin: 7 * 60,
      endMin: 19 * 60,
    });
    expect(windows.every((w) => w.free === 3)).toBe(true);
  });

  it("falls back to the most people free when nobody is free together", () => {
    const busy = [[mon(7 * 60, 19 * 60)], [mon(7 * 60, 19 * 60)]];
    const windows = bestWindows(freeCounts(busy, 5), 2);
    expect(windows[0]).toMatchObject({ free: 2, dayIndex: 1 });
  });

  it("adds Saturday only when someone has a Saturday class", () => {
    expect(dayCount([[mon(480, 540)]])).toBe(5);
    expect(dayCount([[{ dayIndex: 5, startMin: 480, endMin: 540 }]])).toBe(6);
  });
});

describe("sameClass", () => {
  it("lists classes two or more members show", () => {
    const block = { courseCode: "CMSC 21", section: "T", type: "LEC" };
    expect(
      sameClass([
        { name: "Mika", blocks: [block, block] },
        { name: "Bea", blocks: [block] },
        { name: "Jon", blocks: [{ ...block, courseCode: "MATH 27" }] },
      ]),
    ).toEqual([
      {
        label: "CMSC 21 LEC T",
        courseCode: "CMSC 21",
        section: "T",
        type: "LEC",
        names: ["Mika", "Bea"],
      },
    ]);
  });
});

describe("evaluateOfferingsForGroup", () => {
  const offering = (
    section: string,
    schedule: string[],
  ): ClassOfferingGroup => ({
    key: `STS 1::${section}`,
    courseCode: "STS 1",
    courseTitle: "Science, Technology and Society",
    section,
    sections: [
      {
        id: 1,
        termId: 1262,
        courseCode: "STS 1",
        courseTitle: "Science, Technology and Society",
        section,
        type: "LEC",
        schedule,
        roomId: 10,
        roomCode: "PS C-100",
        directions: null,
      },
    ],
  });

  const members: GroupMemberView[] = [
    {
      id: 1,
      name: "Mika",
      isOwner: true,
      showClasses: true,
      changedAt: null,
      changed: null,
      updatedAt: null,
      stale: 0,
      blocks: [
        {
          dayIndex: 1,
          startMin: 10 * 60,
          endMin: 11 * 60 + 30,
          courseCode: "STS 1",
          section: "X",
          type: "LEC",
        },
      ],
    },
    {
      id: 2,
      name: "Jon",
      isOwner: false,
      showClasses: false,
      changedAt: null,
      changed: null,
      updatedAt: null,
      stale: 0,
      blocks: [{ dayIndex: 0, startMin: 8 * 60, endMin: 9 * 60 }],
    },
    {
      id: 3,
      name: "Bea",
      isOwner: false,
      showClasses: true,
      changedAt: null,
      changed: null,
      updatedAt: null,
      stale: 0,
      blocks: [
        {
          dayIndex: 0,
          startMin: 8 * 60,
          endMin: 9 * 60,
          courseCode: "MATH 27",
          section: "A",
          type: "LEC",
        },
      ],
    },
  ];

  it("ranks sections everyone can take first and boosts sections a friend already has", () => {
    const results = evaluateOfferingsForGroup(
      [
        offering("A", ["MWF 08:00AM-09:00AM"]),
        offering("Y", ["TTh 01:00PM-02:30PM"]),
        offering("X", ["TTh 10:00AM-11:30AM"]),
      ],
      members,
    );
    expect(results.map((r) => r.offering.section)).toEqual(["X", "Y", "A"]);
    expect(results[0].fitCount).toBe(3);
    expect(results[0].inSectionMembers).toEqual(["Mika"]);
    expect(results[0].freeMembers).toEqual(["Jon", "Bea"]);
    expect(results[2].fitCount).toBe(1);
    expect(results[2].conflicts).toEqual([
      { name: "Jon" },
      { name: "Bea", courseCode: "MATH 27", section: "A" },
    ]);
  });

  it("ignores a member own old section of the same course when checking switchable fit", () => {
    const results = evaluateOfferingsForGroup(
      [offering("Z", ["TTh 10:00AM-11:30AM"])],
      members,
    );
    expect(results[0].fitCount).toBe(3);
    expect(results[0].switchableMembers).toEqual([
      { name: "Mika", fromSection: "X" },
    ]);
    expect(results[0].conflicts).toEqual([]);
  });

  it("finds shared courses taken in different sections", () => {
    const mixed: GroupMemberView[] = [
      ...members,
      {
        id: 4,
        name: "Kim",
        isOwner: false,
        showClasses: true,
        changedAt: null,
        changed: null,
        updatedAt: null,
        stale: 0,
        blocks: [
          {
            dayIndex: 2,
            startMin: 13 * 60,
            endMin: 14 * 60,
            courseCode: "STS 1",
            section: "Y",
            type: "LEC",
          },
        ],
      },
    ];
    expect(sharedCoursesToAlign(mixed)).toEqual([
      {
        courseCode: "STS 1",
        members: [
          { name: "Mika", section: "X" },
          { name: "Kim", section: "Y" },
        ],
      },
    ]);
  });
});

describe("share formatting", () => {
  it("formats group free windows without interpuncts or em dashes", () => {
    const text = formatGroupSummary(
      "CMSC 21 group",
      3,
      [{ dayIndex: 0, startMin: 13 * 60, endMin: 16 * 60, free: 3 }],
      "https://room-tba.uplb.tools/planner/friends/abc123def456",
    );
    expect(text).toContain("CMSC 21 group (3 people)");
    expect(text).toContain("Everyone's free:");
    expect(text).toContain("Mon 1 to 4 PM");
    expect(text).not.toMatch(/[\u00b7\u2014]/);
  });

  it("formats a section share snippet", () => {
    const text = formatOfferingShareText(
      {
        key: "STS 1::X",
        courseCode: "STS 1",
        courseTitle: null,
        section: "X",
        sections: [
          {
            id: 1,
            termId: 1262,
            courseCode: "STS 1",
            courseTitle: null,
            section: "X",
            type: "LEC",
            schedule: ["TTh 10:00AM-11:30AM"],
            roomId: null,
            roomCode: "PS C-100",
            directions: null,
          },
        ],
      },
      3,
      3,
      "https://room-tba.uplb.tools/planner/friends/abc123def456",
    );
    expect(text).toContain("STS 1 X (");
    expect(text).toContain("all 3 free");
    expect(text).not.toMatch(/[\u00b7\u2014]/);
  });
});
