/**
 * "Know where this class is?" proposals: a contributor names the room of a
 * Room TBA meeting class. Entity type "class", patch `{ roomCode }`. The
 * room only goes live when an editor approves it in the review queue.
 */
import { ProposalValidationError } from "./create-proposal-validation";

const MAX_ROOM_CODE_LENGTH = 64;

/** Returns the cleaned patch or throws a ProposalValidationError. */
export function validateClassRoomPatch(patch: Record<string, unknown>): {
  roomCode: string;
} {
  const keys = Object.keys(patch);
  if (keys.length !== 1 || keys[0] !== "roomCode") {
    throw new ProposalValidationError("Class suggestions can only set a room.");
  }
  const raw = patch.roomCode;
  const roomCode =
    typeof raw === "string" ? raw.trim().replace(/\s+/g, " ") : "";
  if (!roomCode) {
    throw new ProposalValidationError("Enter a room code.");
  }
  if (roomCode.length > MAX_ROOM_CODE_LENGTH) {
    throw new ProposalValidationError("That room code is too long.");
  }
  return { roomCode };
}

/** "CMSC 21 LEC 1" for queue labels and toasts. */
export function classProposalLabel(row: {
  courseCode: string | null;
  type: string | null;
  section: string | null;
}): string {
  return (
    [row.courseCode, row.type, row.section]
      .filter((part): part is string => !!part?.trim())
      .join(" ") || "Class"
  );
}
