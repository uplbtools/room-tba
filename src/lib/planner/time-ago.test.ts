import { describe, expect, it } from "bun:test";
import { timeAgo } from "./time-ago.js";

const now = Date.parse("2026-12-10T10:00:00Z");
const ago = (ms: number) => new Date(now - ms).toISOString();

describe("timeAgo", () => {
  it("reads minutes, hours and days", () => {
    expect(timeAgo(ago(20_000), now)).toBe("just now");
    expect(timeAgo(ago(2 * 60_000), now)).toBe("2 min ago");
    expect(timeAgo(ago(60 * 60_000), now)).toBe("1 hour ago");
    expect(timeAgo(ago(5 * 3600_000), now)).toBe("5 hours ago");
    expect(timeAgo(ago(48 * 3600_000), now)).toBe("2 days ago");
  });
});
