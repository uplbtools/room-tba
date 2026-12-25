import { afterEach, describe, expect, test } from "bun:test";
import {
  campusSyncedLabel,
  staleCampusTables,
  watchForStaleData,
} from "./stale-check";

/** A document whose visibility the test flips by hand. */
function fakeDocument(initial: DocumentVisibilityState = "visible") {
  const listeners = new Set<() => void>();
  const doc = {
    visibilityState: initial,
    addEventListener: (_type: string, fn: () => void) => listeners.add(fn),
    removeEventListener: (_type: string, fn: () => void) =>
      listeners.delete(fn),
  };
  const setVisibility = (state: DocumentVisibilityState) => {
    doc.visibilityState = state;
    for (const fn of listeners) fn();
  };
  return {
    doc: doc as unknown as Document,
    setVisibility,
    listenerCount: () => listeners.size,
  };
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("staleCampusTables", () => {
  test("lists only tables whose remote key moved", () => {
    const local = { buildings: "b1", places: "p1", classes: "c1" };
    const remote = { buildings: "b2", places: "p1", classes: "c1" };
    expect(staleCampusTables(remote, local)).toEqual(["buildings"]);
  });

  test("a table the server doesn't report is not stale", () => {
    expect(staleCampusTables({ buildings: null }, { buildings: "b1" })).toEqual(
      [],
    );
  });

  test("a table this device keeps no key for isn't compared", () => {
    expect(staleCampusTables({ classes: "c2" }, { classes: "" })).toEqual([]);
    expect(staleCampusTables({ dorms: "d1" }, null)).toEqual([]);
  });

  test("ignores tables AppRoot's refresh doesn't own", () => {
    expect(staleCampusTables({ rooms: "r2" }, { rooms: "" })).toEqual([]);
  });
});

describe("watchForStaleData", () => {
  let stop: (() => void) | null = null;
  afterEach(() => {
    stop?.();
    stop = null;
  });

  test("checks when the page becomes visible again", async () => {
    let clock = 0;
    let checks = 0;
    const { doc, setVisibility } = fakeDocument();
    stop = watchForStaleData({
      check: async () => {
        checks += 1;
      },
      doc,
      now: () => clock,
      minGapMs: 60_000,
      intervalMs: 1_000_000,
    });

    setVisibility("hidden");
    clock = 5 * 60_000;
    setVisibility("visible");
    await flush();
    expect(checks).toBe(1);
  });

  test("throttles quick tab switches", async () => {
    let clock = 0;
    let checks = 0;
    const { doc, setVisibility } = fakeDocument();
    stop = watchForStaleData({
      check: async () => {
        checks += 1;
      },
      doc,
      now: () => clock,
      minGapMs: 60_000,
      intervalMs: 1_000_000,
    });

    // Boot just checked, so a switch right away is skipped.
    clock = 10_000;
    setVisibility("hidden");
    setVisibility("visible");
    await flush();
    expect(checks).toBe(0);

    clock = 120_000;
    setVisibility("hidden");
    setVisibility("visible");
    await flush();
    clock = 130_000;
    setVisibility("hidden");
    setVisibility("visible");
    await flush();
    expect(checks).toBe(1);
  });

  test("never runs two checks at once", async () => {
    let clock = 0;
    let checks = 0;
    let release: () => void = () => {};
    const { doc, setVisibility } = fakeDocument();
    stop = watchForStaleData({
      check: () => {
        checks += 1;
        return new Promise<void>((resolve) => {
          release = resolve;
        });
      },
      doc,
      now: () => clock,
      minGapMs: 0,
      intervalMs: 1_000_000,
    });

    clock = 1;
    setVisibility("hidden");
    setVisibility("visible");
    clock = 2;
    setVisibility("hidden");
    setVisibility("visible");
    await flush();
    expect(checks).toBe(1);
    release();
  });

  test("polls on an interval while visible and stops while hidden", async () => {
    let clock = 0;
    let checks = 0;
    const { doc, setVisibility } = fakeDocument();
    stop = watchForStaleData({
      check: async () => {
        checks += 1;
      },
      doc,
      now: () => (clock += 100),
      minGapMs: 0,
      intervalMs: 20,
    });

    await new Promise((resolve) => setTimeout(resolve, 70));
    const whileVisible = checks;
    expect(whileVisible).toBeGreaterThanOrEqual(2);

    setVisibility("hidden");
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(checks).toBe(whileVisible);
  });

  test("a failing check is logged and doesn't stop later checks", async () => {
    let clock = 0;
    let checks = 0;
    const realError = console.error;
    console.error = () => {};
    const { doc, setVisibility } = fakeDocument();
    stop = watchForStaleData({
      check: async () => {
        checks += 1;
        throw new Error("network");
      },
      doc,
      now: () => clock,
      minGapMs: 0,
      intervalMs: 1_000_000,
    });
    try {
      clock = 1;
      setVisibility("hidden");
      setVisibility("visible");
      await flush();
      clock = 2;
      setVisibility("hidden");
      setVisibility("visible");
      await flush();
      expect(checks).toBe(2);
    } finally {
      console.error = realError;
    }
  });

  test("stop removes the listener", () => {
    const { doc, listenerCount } = fakeDocument();
    const stopWatch = watchForStaleData({ check: async () => {}, doc });
    expect(listenerCount()).toBe(1);
    stopWatch();
    expect(listenerCount()).toBe(0);
  });
});

describe("campusSyncedLabel", () => {
  const now = Date.UTC(2026, 11, 2, 12, 0);
  test.each([
    [null, "Not synced yet"],
    [now - 20_000, "Synced just now"],
    [now - 5 * 60_000, "Synced 5 min ago"],
    [now - 60 * 60_000, "Synced 1 hour ago"],
    [now - 3 * 60 * 60_000, "Synced 3 hours ago"],
    [now - 2 * 24 * 60 * 60_000, "Synced 2 days ago"],
  ])("%p reads %p", (at, label) => {
    expect(campusSyncedLabel(at, now)).toBe(label);
  });
});
