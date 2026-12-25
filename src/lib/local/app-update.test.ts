import { afterEach, describe, expect, it } from "bun:test";
import {
  UNSTAMPED_BUILD_ID,
  fetchDeployedBuildId,
  freshenAppShell,
  isNewerBuild,
  resolveServerBuildId,
} from "./app-update";

const json = (body: unknown, status = 200) =>
  (() =>
    Promise.resolve(
      Response.json(body, { status }),
    )) as unknown as typeof fetch;

describe("fetchDeployedBuildId", () => {
  it("reads the id", async () => {
    expect(await fetchDeployedBuildId(json({ id: "abc" }))).toBe("abc");
  });
  it("returns null on a failed response, a bad body or a network error", async () => {
    expect(await fetchDeployedBuildId(json({ id: "abc" }, 500))).toBeNull();
    expect(await fetchDeployedBuildId(json({ id: 7 }))).toBeNull();
    const offline = (() =>
      Promise.reject(new TypeError("offline"))) as unknown as typeof fetch;
    expect(await fetchDeployedBuildId(offline)).toBeNull();
  });
});

describe("isNewerBuild", () => {
  it("flags a different deploy", () => {
    expect(isNewerBuild("b", "a")).toBe(true);
  });
  it("ignores the same deploy, an unknown answer, dev builds and unstamped tokens", () => {
    expect(isNewerBuild("a", "a")).toBe(false);
    expect(isNewerBuild(null, "a")).toBe(false);
    expect(isNewerBuild("b", "dev")).toBe(false);
    expect(isNewerBuild("dev", "a")).toBe(false);
    expect(isNewerBuild("__ROOM_TBA_CLIENT_BUILD_HASH__", "a")).toBe(false);
    expect(isNewerBuild("b", "__ROOM_TBA_CLIENT_BUILD_HASH__")).toBe(false);
  });
});

describe("resolveServerBuildId", () => {
  it("keeps a stamped build id even when Vercel env vars are present", () => {
    expect(
      resolveServerBuildId("0123456789abcdef", {
        VERCEL_GIT_COMMIT_SHA: "deadbeef",
        VERCEL_DEPLOYMENT_ID: "dpl_123",
      }),
    ).toBe("0123456789abcdef");
  });

  it("falls back to Vercel env vars only when unstamped and never emits the placeholder", () => {
    expect(
      resolveServerBuildId(UNSTAMPED_BUILD_ID, {
        VERCEL_GIT_COMMIT_SHA: "abc1234",
        VERCEL_DEPLOYMENT_ID: "dpl_999",
      }),
    ).toBe("abc1234");
    expect(
      resolveServerBuildId(UNSTAMPED_BUILD_ID, {
        VERCEL_DEPLOYMENT_ID: "dpl_999",
      }),
    ).toBe("dpl_999");
    expect(resolveServerBuildId(UNSTAMPED_BUILD_ID, {})).toBe("dev");
    expect(resolveServerBuildId("dev", { VERCEL_GIT_COMMIT_SHA: "abc" })).toBe(
      "dev",
    );
  });
});

describe("freshenAppShell", () => {
  const saved = {
    nav: Object.getOwnPropertyDescriptor(globalThis, "navigator"),
    caches: Object.getOwnPropertyDescriptor(globalThis, "caches"),
  };
  afterEach(() => {
    for (const [name, d] of [
      ["navigator", saved.nav],
      ["caches", saved.caches],
    ] as const) {
      if (d) Object.defineProperty(globalThis, name, d);
      else Reflect.deleteProperty(globalThis, name);
    }
  });

  it("unregisters workers and deletes only the precache", async () => {
    const unregistered: string[] = [];
    const deleted: string[] = [];
    Object.defineProperty(globalThis, "navigator", {
      configurable: true,
      value: {
        serviceWorker: {
          getRegistrations: async () => [
            { unregister: async () => void unregistered.push("sw") },
          ],
        },
      },
    });
    Object.defineProperty(globalThis, "caches", {
      configurable: true,
      value: {
        keys: async () => [
          "workbox-precache-v2-https://room-tba.uplb.tools/",
          "map-tiles",
          "pglite-wasm",
          "app-data-snapshot",
        ],
        delete: async (name: string) => void deleted.push(name),
      },
    });
    await freshenAppShell();
    expect(unregistered).toEqual(["sw"]);
    expect(deleted).toEqual([
      "workbox-precache-v2-https://room-tba.uplb.tools/",
    ]);
  });
});
