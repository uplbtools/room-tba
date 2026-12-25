import { describe, expect, it } from "bun:test";
import {
  classProposalLabel,
  validateClassRoomPatch,
} from "./class-room-proposal";

describe("validateClassRoomPatch", () => {
  it("trims and collapses the room code", () => {
    expect(validateClassRoomPatch({ roomCode: "  BS   C-125 " })).toEqual({
      roomCode: "BS C-125",
    });
  });

  it("rejects empty codes and extra fields", () => {
    expect(() => validateClassRoomPatch({ roomCode: " " })).toThrow(
      "Enter a room code.",
    );
    expect(() =>
      validateClassRoomPatch({ roomCode: "BS C-125", schedule: ["M 1-2"] }),
    ).toThrow("Class suggestions can only set a room.");
    expect(() => validateClassRoomPatch({ roomId: 3 })).toThrow();
    expect(() => validateClassRoomPatch({ roomCode: "x".repeat(65) })).toThrow(
      "That room code is too long.",
    );
  });
});

describe("classProposalLabel", () => {
  it("joins course, type and section", () => {
    expect(
      classProposalLabel({ courseCode: "CMSC 21", type: "LEC", section: "A" }),
    ).toBe("CMSC 21 LEC A");
    expect(
      classProposalLabel({ courseCode: null, type: null, section: null }),
    ).toBe("Class");
  });
});
