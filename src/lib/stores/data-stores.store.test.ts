import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { ClassMapValue } from "@lib/types";

const { getJSONFetch, getLocalClassesForRoom } = vi.hoisted(() => ({
  getJSONFetch: vi.fn(),
  getLocalClassesForRoom: vi.fn(),
}));

vi.mock("../local/data/utils.js", () => ({
  getJSONFetch,
  getBuildingIdsWithClasses: vi.fn(),
  getLocalClassesForRoom,
}));

import { RoomClassesStore, TermStore } from "./data-stores.svelte.js";
import { ACTIVE_TERM_LS_KEY } from "./store-types.js";
import { SidebarStore } from "./ui-stores.svelte.js";

const sample = (id: number): ClassMapValue =>
  ({
    id,
    courseCode: "CMSC 128",
    section: "AB",
    type: "LEC",
    schedule: ["MW 07:00AM-08:00AM"],
    roomCode: "NL",
    directions: null,
    courseTitle: "Software Engineering",
    roomId: 1,
    termId: 1252,
  }) as ClassMapValue;

describe("RoomClassesStore", () => {
  beforeEach(() => {
    getJSONFetch.mockReset();
    getLocalClassesForRoom.mockReset();
    getJSONFetch.mockResolvedValue([]);
    getLocalClassesForRoom.mockResolvedValue(null);
  });

  test("waits for a term and always scopes room requests to it", async () => {
    const store = new RoomClassesStore();

    await store.load("NL", null);
    expect(getJSONFetch).not.toHaveBeenCalled();
    expect(getLocalClassesForRoom).not.toHaveBeenCalled();

    await store.load("NL", 1252);
    expect(getLocalClassesForRoom).toHaveBeenCalledWith("NL", 1252);
    expect(getJSONFetch).toHaveBeenCalledWith(
      "/api/classes?room_code=NL&term_id=1252",
    );
  });

  test("is loading while the local lookup runs, not empty", async () => {
    const store = new RoomClassesStore();
    const done = store.load("NL", 1252);
    expect(store.loading).toBe(true);
    await done;
    expect(store.loading).toBe(false);
  });

  test("paints PGlite rows immediately then refreshes from API (#415)", async () => {
    const localRows = [sample(1)];
    const apiRows = [sample(1), sample(2)];
    getLocalClassesForRoom.mockResolvedValueOnce(localRows);
    getJSONFetch.mockResolvedValueOnce(apiRows);

    const store = new RoomClassesStore();
    await store.load("NL", 1252);

    expect(store.classes).toEqual(localRows);
    expect(store.loading).toBe(false);

    await vi.waitFor(() => {
      expect(store.classes).toEqual(apiRows);
    });
    expect(getJSONFetch).toHaveBeenCalledWith(
      "/api/classes?room_code=NL&term_id=1252",
    );
  });
});

describe("TermStore", () => {
  test("a second init waits for the same terms load", async () => {
    getJSONFetch.mockReset();
    getJSONFetch.mockResolvedValueOnce([{ id: 1261, classCount: 13274 }]);
    const store = new TermStore();
    void store.init();
    await store.init();
    expect(store.terms.find((t) => t.id === 1261)?.classCount).toBe(13274);
    expect(getJSONFetch).toHaveBeenCalledTimes(1);
  });
});

describe("TermStore refresh", () => {
  test("refetches past the edge cache and keeps a pick that still exists", async () => {
    getJSONFetch.mockReset();
    getJSONFetch.mockResolvedValueOnce([{ id: 1261, classCount: 10 }]);
    const store = new TermStore();
    await store.init();
    store.activeTermId = 1261;

    getJSONFetch.mockResolvedValueOnce([
      { id: 1261, classCount: 10 },
      { id: 1262, classCount: 4 },
    ]);
    await store.refresh("t2.c2");

    expect(getJSONFetch).toHaveBeenLastCalledWith("/api/terms?v=t2.c2");
    expect(store.terms.map((t) => t.id)).toEqual([1261, 1262]);
    expect(store.pickedTermId).toBe(1261);
  });

  test("drops a pick the server no longer lists", async () => {
    getJSONFetch.mockReset();
    getJSONFetch.mockResolvedValueOnce([{ id: 1253, classCount: 1 }]);
    const store = new TermStore();
    await store.init();
    store.activeTermId = 1253;

    getJSONFetch.mockResolvedValueOnce([{ id: 1261, classCount: 10 }]);
    await store.refresh("t3.c3");
    expect(store.pickedTermId).toBeNull();
  });

  test("does nothing before the first load", async () => {
    getJSONFetch.mockReset();
    await new TermStore().refresh("t1.c1");
    expect(getJSONFetch).not.toHaveBeenCalled();
  });
});

describe("TermStore planner default", () => {
  const terms = [
    {
      id: 1262,
      label: "AY 2026-2027 2nd Semester",
      startsOn: null,
      endsOn: null,
      isDefault: false,
      isActive: true,
      sortOrder: 0,
      classesImportedAt: "2026-12-03T12:00:00",
      classCount: 40,
    },
    {
      id: 1261,
      label: "AY 2026-2027 1st Semester",
      startsOn: "2026-08-17",
      endsOn: "2026-12-06",
      isDefault: true,
      isActive: true,
      sortOrder: 0,
      classesImportedAt: "2026-08-01T12:00:00",
      classCount: 13274,
    },
  ];

  const load = async () => {
    const sidebar = new SidebarStore();
    const store = new TermStore(() => sidebar.panelOpen === "planner");
    await store.init();
    return { sidebar, store };
  };

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-03T09:00:00+08:00"));
    getJSONFetch.mockReset();
    getJSONFetch.mockResolvedValue(terms);
    localStorage.removeItem(ACTIVE_TERM_LS_KEY);
    window.history.replaceState(null, "", "/");
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  test("the planner opens on the newer imported term and the map keeps the default", async () => {
    const { sidebar, store } = await load();
    expect(store.activeTermId).toBe(1261);

    sidebar.changeOpened("planner");
    expect(store.activeTermId).toBe(1262);
    expect(store.defaultTermId).toBe(1262);

    sidebar.changeOpened("map");
    expect(store.activeTermId).toBe(1261);
    expect(localStorage.getItem(ACTIVE_TERM_LS_KEY)).toBeNull();
  });

  test("a stored pick wins on both screens", async () => {
    localStorage.setItem(ACTIVE_TERM_LS_KEY, "1261");
    const { sidebar, store } = await load();
    sidebar.changeOpened("planner");
    expect(store.activeTermId).toBe(1261);
  });

  test("picking a term persists it and keeps the planner URL clean", async () => {
    window.history.replaceState(null, "", "/planner");
    const { sidebar, store } = await load();
    sidebar.changeOpened("planner");

    store.setTerm(1261);
    expect(localStorage.getItem(ACTIVE_TERM_LS_KEY)).toBe("1261");
    expect(window.location.search).toBe("?term=1261");

    store.setTerm(1262);
    expect(window.location.search).toBe("");
    sidebar.changeOpened("map");
    expect(store.activeTermId).toBe(1262);
  });

  test("keeps the default when no newer term has imported classes", async () => {
    getJSONFetch.mockResolvedValue(
      terms.map((t) => (t.id === 1262 ? { ...t, classesImportedAt: null } : t)),
    );
    const { sidebar, store } = await load();
    sidebar.changeOpened("planner");
    expect(store.activeTermId).toBe(1261);
  });
});
