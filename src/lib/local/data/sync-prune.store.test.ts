import { beforeAll, describe, expect, test, vi } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { PGLITE_INIT_SQL } from "./pglite-schema.generated";
import type { BuildingData, PlaceData, RoomData } from "@lib/types";

const { db, ready } = vi.hoisted(() => ({
  db: { current: null as PGlite | null },
  ready: { current: null as Promise<unknown> | null },
}));

vi.mock("./pgliteDB", () => ({
  getDB: async () => {
    await ready.current;
    return Object.assign(db.current as PGlite, { waitReady: ready.current });
  },
  isLocalCacheReady: () => true,
}));

// Progress counters only.
vi.mock("@lib/store.svelte", () => ({
  syncToastStore: new Proxy({}, { get: () => () => {} }),
}));

import {
  checkLocalBuildingRoom,
  getLocalBuildingRooms,
  localBuildingSyncStatus,
  syncBuildingRooms,
  syncBuildings,
  syncDivisions,
  syncPlaces,
} from "./sync";
import { fetchEntityRoomsRemote } from "./utils";
import type { DivisionData } from "@lib/types";

db.current = new PGlite();
ready.current = db.current.exec(PGLITE_INIT_SQL);

const building = (id: number, buildingName: string) =>
  ({
    id,
    buildingName,
    lon: 121,
    lat: 14,
    directions: "",
    buildingType: "academic",
    version: 1,
    updatedAt: "2026-12-01T00:00:00Z",
  }) as unknown as BuildingData;

const place = (id: number) =>
  ({
    id,
    name: `Pin ${id}`,
    category: "landmark",
    lat: 14,
    lon: 121,
    description: null,
    hours: null,
    websiteLink: null,
    facebookLink: null,
    version: 1,
    updatedAt: "2026-12-01T00:00:00Z",
  }) as unknown as PlaceData;

const room = (id: number, buildingId: number) =>
  ({
    id,
    code: `R${id}`,
    directions: null,
    buildingId,
    collegeId: null,
    divisionId: null,
    version: 1,
    updatedAt: "2026-12-01T00:00:00Z",
  }) as unknown as RoomData;

const ids = async (table: string) =>
  (
    await (db.current as PGlite).query<{ id: number }>(
      `SELECT id FROM "${table}" ORDER BY id`,
    )
  ).rows.map((row) => row.id);

describe("sync drops rows the server no longer has", () => {
  beforeAll(async () => {
    await ready.current;
    localStorage.setItem("sync-key", JSON.stringify({ buildings: "" }));
    // Booting WASM Postgres takes seconds on a loaded machine.
  }, 60_000);

  test("a merged building leaves the cache", async () => {
    const stale = { valid: false, newKey: "b1" };
    await syncBuildings(stale, [building(1, "A"), building(2, "B")], true);
    expect(await ids("buildings")).toEqual([1, 2]);

    const next = { valid: false, newKey: "b2" };
    await syncBuildings(next, [building(1, "A renamed")], true);
    expect(await ids("buildings")).toEqual([1]);
    const { rows } = await (db.current as PGlite).query<{
      building_name: string;
    }>("SELECT building_name FROM buildings WHERE id = 1");
    expect(rows[0]?.building_name).toBe("A renamed");
  });

  test("a deleted pin leaves the cache", async () => {
    await syncPlaces(
      { valid: false, newKey: "p1" },
      [place(7), place(8)],
      true,
    );
    await syncPlaces({ valid: false, newKey: "p2" }, [place(8)], true);
    expect(await ids("places")).toEqual([8]);
  });

  test("a cached response never prunes", async () => {
    await syncPlaces({ valid: false, newKey: "p3" }, [place(9)], false);
    expect(await ids("places")).toEqual([8]);
  });

  test("an empty server list empties the table, as on screen", async () => {
    await syncPlaces({ valid: false, newKey: "p4" }, [], true);
    expect(await ids("places")).toEqual([]);
  });

  test("a merged room leaves its building's cached rooms only", async () => {
    await syncBuildingRooms(false, 1, [room(10, 1), room(11, 1)]);
    await syncBuildingRooms(false, 2, [room(20, 2)]);
    await syncBuildingRooms(false, 1, [room(10, 1)]);
    expect(await ids("rooms")).toEqual([10, 20]);
  });

  test("refetch fixes an old local room row with no division and saves the rooms key only on success", async () => {
    const realFetch = globalThis.fetch;
    try {
      await syncBuildings(
        { valid: false, newKey: "b3" },
        [building(1, "PS")],
        true,
      );
      await syncDivisions(
        { valid: false, newKey: "d1" },
        [
          {
            id: 7,
            divisionName: "ICS",
            collegeId: null,
            websiteLink: null,
            version: 1,
            updatedAt: "2026-12-01T00:00:00Z",
          } as unknown as DivisionData,
        ],
        true,
      );

      // Seed an old cached room with no division under rooms key "r1".
      await syncBuildingRooms(false, 1, [room(10, 1)], "r1");
      expect(
        (await getLocalBuildingRooms(1))?.find((r) => r.id === 10)?.divisionId,
      ).toBeNull();
      expect(JSON.parse(localStorage.getItem("sync-key") ?? "{}").rooms).toBe(
        "r1",
      );

      // Remote rooms key bumps to "r2": local row is flagged stale.
      expect(await checkLocalBuildingRoom(1, "r2")).toBe(false);
      expect((await localBuildingSyncStatus(1))?.roomsFetched).toBe(false);

      // A failed refetch must not save the new rooms key or mark rooms_fetched.
      globalThis.fetch = (async () =>
        new Response("boom", { status: 500 })) as typeof fetch;
      await expect(
        fetchEntityRoomsRemote("building", 1, "r2", {
          attempts: 2,
          baseDelayMs: 1,
          maxDelayMs: 2,
        }),
      ).rejects.toThrow();
      expect(JSON.parse(localStorage.getItem("sync-key") ?? "{}").rooms).toBe(
        "r1",
      );
      expect((await localBuildingSyncStatus(1))?.roomsFetched).toBe(false);

      // A succeeding refetch sends ?v=r2, fills divisionId, and saves "r2".
      let requestedUrl = "";
      globalThis.fetch = (async (input: RequestInfo | URL) => {
        requestedUrl = String(input);
        return new Response(
          JSON.stringify({
            data: [{ ...room(10, 1), divisionId: 7, version: 2 }],
          }),
          { status: 200 },
        );
      }) as typeof fetch;

      const remote = await fetchEntityRoomsRemote("building", 1, "r2", {
        attempts: 1,
      });
      await syncBuildingRooms(false, 1, remote, "r2");

      expect(requestedUrl).toBe("/api/rooms?building_id=1&v=r2");
      const updated = (await getLocalBuildingRooms(1))?.find(
        (r) => r.id === 10,
      );
      expect(updated?.divisionId).toBe(7);
      expect(updated?.divisionName).toBe("ICS");
      expect(JSON.parse(localStorage.getItem("sync-key") ?? "{}").rooms).toBe(
        "r2",
      );
      expect(await checkLocalBuildingRoom(1, "r2")).toBe(true);
    } finally {
      globalThis.fetch = realFetch;
    }
  });
});
