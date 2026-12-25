import { describe, expect, test } from "bun:test";
import {
  NO_REFERRER_PATHS,
  NO_STORE_API_PREFIXES,
  NO_STORE_CACHE_CONTROL,
  SECURITY_HEADERS,
} from "../../src/lib/security-headers";
import { buildSecurityRoutes } from "./vercel-security-routes";

describe("buildSecurityRoutes", () => {
  const routes = buildSecurityRoutes({
    headers: SECURITY_HEADERS,
    noReferrerPaths: NO_REFERRER_PATHS,
    noStorePrefixes: NO_STORE_API_PREFIXES,
    noStoreValue: NO_STORE_CACHE_CONTROL,
  });

  test("the first route adds every security header to every path", () => {
    expect(routes[0]).toEqual({
      src: "^/(?!amis-planner/?$).*$",
      headers: { ...SECURITY_HEADERS },
      continue: true,
    });
  });

  test("only the isolated planner can be framed by AMIS", () => {
    for (const path of ["/amis-planner", "/amis-planner/"]) {
      const headers = Object.assign(
        {},
        ...routes
          .filter((r) => new RegExp(r.src).test(path))
          .map((r) => r.headers),
      );
      expect(headers["X-Frame-Options"]).toBeUndefined();
      expect(headers["Content-Security-Policy"]).toContain(
        "frame-ancestors https://amis.uplb.edu.ph",
      );
    }
    expect(new RegExp(routes[0].src).test("/amis-planner/evil")).toBe(true);
  });

  test("routes only add headers and fall through", () => {
    for (const route of routes) {
      expect(route.continue).toBe(true);
      expect(Object.keys(route)).toEqual(["src", "headers", "continue"]);
    }
  });

  test("path routes match what they should", () => {
    const match = (path: string, header: string) =>
      routes.some(
        (route) =>
          header in route.headers &&
          route !== routes[0] &&
          new RegExp(route.src).test(path),
      );
    expect(match("/verify-email", "Referrer-Policy")).toBe(true);
    expect(match("/reset-password", "Referrer-Policy")).toBe(true);
    expect(match("/reset-passwordx", "Referrer-Policy")).toBe(false);
    expect(match("/api/account/me", "Cache-Control")).toBe(true);
    expect(match("/api/proposals/mine", "Cache-Control")).toBe(true);
    expect(match("/api/buildings", "Cache-Control")).toBe(false);
  });
});
