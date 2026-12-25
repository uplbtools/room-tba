import { describe, expect, it } from "bun:test";
import {
  groupName,
  groupRefs,
  isGroupCode,
  memberToken,
  personName,
  positiveInt,
} from "./group-input";

describe("group input", () => {
  it("trims names and refuses empty or long ones", () => {
    expect(personName("  Mika ")).toBe("Mika");
    expect(() => personName("   ")).toThrow("Enter your name");
    expect(() => personName(["Mika"])).toThrow("Enter your name");
    expect(() => personName("x".repeat(31))).toThrow("30 characters");
    expect(() => groupName("x".repeat(41))).toThrow("40 characters");
  });

  it("accepts only link codes and long enough tokens", () => {
    expect(isGroupCode("abcd2345_-xy")).toBe(true);
    expect(isGroupCode("abcd2345")).toBe(false);
    expect(isGroupCode("ABCD2345_-XY")).toBe(false);
    expect(memberToken("a".repeat(32))).toBe("a".repeat(32));
    expect(() => memberToken("short")).toThrow();
    expect(() => memberToken({ length: 32 })).toThrow();
  });

  it("accepts only bounded lists of string triples", () => {
    const ref = ["CMSC 21", "AB", "LEC"] as [string, string, string];
    expect(groupRefs([ref])).toEqual([ref]);
    expect(() => groupRefs("[]")).toThrow();
    expect(() => groupRefs([["CMSC 21", "AB"]])).toThrow();
    expect(() => groupRefs([["CMSC 21", "AB", 3]])).toThrow();
    expect(() => groupRefs([["x".repeat(17), "AB", "LEC"]])).toThrow();
    expect(() => groupRefs(Array(61).fill(ref))).toThrow();
  });

  it("accepts only whole ids", () => {
    expect(positiveInt(4)).toBe(4);
    for (const bad of ["4", 0, 1.5, null]) {
      expect(() => positiveInt(bad)).toThrow();
    }
  });
});
