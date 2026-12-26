import {
  afterEach,
  beforeEach,
  describe,
  expect,
  jest,
  mock,
  test,
} from "bun:test";

// Record which sync functions the offline directory download invokes.
const calls: string[] = [];

const emptyLoad = () => Promise.resolve({ rows: [], source: "local" as const });
const oneRowLoad = () =>
  Promise.resolve({ rows: [{ id: 1 }], source: "remote" as const });
const syncSpy = (name: string) => () => {
  calls.push(name);
  return Promise.resolve();
};

mock.module("./utils", () => ({
  getBuildings: emptyLoad,
  getColleges: emptyLoad,
  getDivisions: emptyLoad,
  getDorms: emptyLoad,
  // Non-empty so the org/place sync branches actually run.
  getOrganizations: oneRowLoad,
  getPlaces: oneRowLoad,
  getBuildingRooms: emptyLoad,
  getCollegeRooms: emptyLoad,
  getDivisionRooms: emptyLoad,
}));

const syncBuildings = mock(syncSpy("buildings"));

mock.module("./sync", () => ({
  localTableSyncCheck: () => Promise.resolve({ newKey: "k", localKey: null }),
  checkLocalBuildingRoom: () => Promise.resolve(false),
  checkLocalCollegeRoom: () => Promise.resolve(false),
  checkLocalDivisionRoom: () => Promise.resolve(false),
  syncAliasCache: syncSpy("aliases"),
  syncBuildingRooms: syncSpy("buildingRooms"),
  syncBuildings,
  syncCollegeRooms: syncSpy("collegeRooms"),
  syncColleges: syncSpy("colleges"),
  syncDivisionRooms: syncSpy("divisionRooms"),
  syncDivisions: syncSpy("divisions"),
  syncDorms: syncSpy("dorms"),
  syncOrganizations: syncSpy("organizations"),
  syncPlaces: syncSpy("places"),
}));

const { syncCampusDirectoryForOffline } = await import(
  "./campus-directory-sync"
);

describe("syncCampusDirectoryForOffline", () => {
  beforeEach(() => {
    calls.length = 0;
    globalThis.localStorage = {
      getItem: () => null,
      setItem: mock(() => {}),
      removeItem: () => {},
      clear: () => {},
      key: () => null,
      length: 0,
    } as unknown as Storage;
  });

  afterEach(() => {
    calls.length = 0;
  });

  test("a stalled table does not mark the directory as saved", async () => {
    jest.useFakeTimers();
    try {
      const started = Promise.withResolvers<void>();
      syncBuildings.mockImplementationOnce(() => {
        started.resolve();
        return new Promise<void>(() => {});
      });
      const pending = syncCampusDirectoryForOffline();
      await started.promise;
      jest.advanceTimersByTime(20_000);
      expect((await pending).ok).toBe(false);
      expect(localStorage.setItem).not.toHaveBeenCalled();
      expect(calls).not.toContain("aliases");
    } finally {
      jest.useRealTimers();
    }
  });

  test("downloads organizations and places for offline use", async () => {
    const result = await syncCampusDirectoryForOffline();
    expect(result.ok).toBe(true);
    // The whole point of #14: orgs/places must be part of the offline directory.
    expect(calls).toContain("organizations");
    expect(calls).toContain("places");
  });
});
