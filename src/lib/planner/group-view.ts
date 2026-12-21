import { sectionBlocks } from "./conflicts.js";
import { sectionNaturalKey } from "./types.js";

export type GroupRef = [courseCode: string, section: string, type: string];

export type ClassRow = {
  courseCode: string | null;
  section: string | null;
  type: string | null;
  schedule: string[] | null;
  roomCode: string | null;
};

export type GroupBlock = {
  dayIndex: number;
  startMin: number;
  endMin: number;
  courseCode?: string;
  section?: string;
  type?: string;
  roomCode?: string | null;
};

export type GroupMemberRow = {
  id: number;
  name: string;
  isOwner: boolean;
  showClasses: boolean;
  refs: GroupRef[];
  changedAt: string | null;
  changed: string | null;
  updatedAt: string | null;
};

export type GroupMemberView = {
  id: number;
  name: string;
  isOwner: boolean;
  showClasses: boolean;
  changedAt: string | null;
  changed: string | null;
  updatedAt: string | null;
  blocks: GroupBlock[];
  stale: number;
};

export type GroupView = {
  code: string;
  name: string;
  termId: number;
  readOnly: boolean;
  members: GroupMemberView[];
};

export const MAX_GROUP_MEMBERS = 30;

const refKey = (ref: GroupRef) =>
  sectionNaturalKey({ courseCode: ref[0], section: ref[1], type: ref[2] });

/** Course codes added or dropped between two publishes, "MATH 27, CMSC 21", or null when none changed. */
export function changedCourses(
  before: GroupRef[],
  after: GroupRef[],
): string | null {
  const was = new Set(before.map(refKey));
  const now = new Set(after.map(refKey));
  const codes = new Set<string>();
  for (const ref of after) if (!was.has(refKey(ref))) codes.add(ref[0]);
  for (const ref of before) if (!now.has(refKey(ref))) codes.add(ref[0]);
  return codes.size ? [...codes].join(", ").slice(0, 60) : null;
}

/**
 * What the group sees of one member. Course, section and room only leave here for a member who
 * chose to show classes, so a busy-only member is exactly day, start and end.
 */
export function memberView(
  member: GroupMemberRow,
  classes: Map<string, ClassRow>,
): GroupMemberView {
  const blocks: GroupBlock[] = [];
  let stale = 0;
  for (const ref of member.refs) {
    const row = classes.get(refKey(ref));
    if (!row) {
      stale++;
      continue;
    }
    const section = {
      courseCode: ref[0],
      section: ref[1],
      type: ref[2],
      schedule: row.schedule ?? [],
      roomCode: row.roomCode,
      courseTitle: null,
    };
    for (const block of sectionBlocks(section)) {
      blocks.push(
        member.showClasses
          ? { ...block, roomCode: row.roomCode }
          : {
              dayIndex: block.dayIndex,
              startMin: block.startMin,
              endMin: block.endMin,
            },
      );
    }
  }
  return {
    id: member.id,
    name: member.name,
    isOwner: member.isOwner,
    showClasses: member.showClasses,
    changedAt: member.changedAt,
    changed: member.showClasses ? member.changed : null,
    updatedAt: member.updatedAt,
    blocks,
    stale,
  };
}
