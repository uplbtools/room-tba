/** AMIS class types that normally meet in a campus room (import + room schedules). */
export const ROOM_SCHEDULED_CLASS_TYPES = new Set([
  "LEC",
  "LAB",
  "RCT", // recitation — child of LEC, usually has its own facility_id
  "CPT", // computime / computer lab sibling of LAB
]);

/** AMIS types imported without a required room (thesis, SP, etc.). */
export const NON_ROOM_CLASS_TYPES: Readonly<
  Record<string, { label: string; description: string }>
> = {
  THE: {
    label: "Thesis",
    description: "Thesis sections usually have no fixed room in AMIS.",
  },
  SPR: {
    label: "Special problem",
    description: "Special-problem sections usually have no fixed room in AMIS.",
  },
  PRA: {
    label: "Practicum",
    description:
      "Practicum sections may meet off-campus or without a room code.",
  },
  DSR: {
    label: "Dissertation",
    description: "Dissertation sections usually have no fixed room in AMIS.",
  },
  IND: {
    label: "Independent study",
    description: "Independent study usually has no fixed room in AMIS.",
  },
  SEM: {
    label: "Seminar",
    description: "Seminar sections may meet without a room code.",
  },
  STO: {
    label: "Special topics",
    description: "Special topics sections may meet without a room code.",
  },
  FLD: {
    label: "Field work",
    description: "Field work usually meets off-campus or without a room code.",
  },
};

/**
 * Section types that never meet in a room. The app labels them "No room
 * needed" instead of TBA. SEM, STO and FLD stay out: they usually meet.
 */
export const NO_ROOM_NEEDED_CLASS_TYPES = new Set([
  "THE",
  "SPR",
  "PRA",
  "DSR",
  "IND",
]);

/** Short copy for room schedule panels (per-room class lists). */
export const ROOM_SCHEDULE_SCOPE_NOTE =
  "Schedules list lecture, lab, recitation, and similar sections with assigned rooms. Thesis, special problem, dissertation, and similar sections usually are not tied to a room in AMIS, so they don't appear here.";

/** Short copy for class browse / course-prefix search. */
export const CLASS_BROWSE_SCOPE_NOTE =
  "Class search lists lecture, lab, recitation, thesis, special problem, dissertation, and similar sections. Thesis and similar sections don't need a room. Other sections without a room in AMIS show as unassigned.";

export const NO_ASSIGNED_ROOM_LABEL = "No assigned room";

/**
 * Disclaimer for course/section data during enrollment. Offerings are not final
 * until the last day of change of matriculation. Kept date-free on purpose so it
 * stays correct across terms.
 */
export const COURSE_CHANGE_DISCLAIMER =
  "Course offerings may still change up to the last day of change of matriculation.";

export function isRoomScheduledClassType(type: string | null | undefined) {
  if (!type) return false;
  return ROOM_SCHEDULED_CLASS_TYPES.has(type.trim().toUpperCase());
}

export function isNonRoomClassType(type: string | null | undefined) {
  if (!type) return false;
  return type.trim().toUpperCase() in NON_ROOM_CLASS_TYPES;
}

export function isNoRoomNeededClassType(type: string | null | undefined) {
  if (!type) return false;
  return NO_ROOM_NEEDED_CLASS_TYPES.has(type.trim().toUpperCase());
}

/** "No room needed (thesis)" for THE/SPR/…, null for meeting types. */
export function noRoomNeededLabel(type: string | null | undefined) {
  if (!isNoRoomNeededClassType(type)) return null;
  return `No room needed (${classTypeDisplayLabel(type).toLowerCase()})`;
}

export function classTypeDisplayLabel(type: string | null | undefined) {
  if (!type) return "Class";
  const key = type.trim().toUpperCase();
  return NON_ROOM_CLASS_TYPES[key]?.label ?? key;
}
