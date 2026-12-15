import { describe, it, expect } from "bun:test";
import {
  DEFAULT_DESCRIPTION,
  DEFAULT_OG_IMAGE_ALT,
  DEFAULT_TITLE,
  OG_LOCALE,
  OG_SITE_NAME,
  absoluteUrl,
  ogCardPath,
  ogImageUrl,
} from "@lib/site";

describe("OG meta helpers", () => {
  it("exports unified UPLB Tools OG site metadata", () => {
    expect(OG_SITE_NAME).toBe("Room TBA by UPLB Tools");
    expect(OG_LOCALE).toBe("en_PH");
    expect(DEFAULT_TITLE).toBe("Room TBA | UPLB campus map and room finder");
    expect(DEFAULT_DESCRIPTION).toBe(
      "Find UPLB rooms and buildings on a 3D campus map. Plan your class schedule offline with cached campus data.",
    );
    expect(DEFAULT_OG_IMAGE_ALT).toBe(
      "Room TBA 3D campus map and schedule preview for UP Los Baños",
    );
  });
  it("ogImageUrl returns absolute image URL", () => {
    const url = ogImageUrl();
    expect(url).toContain("/og.png");
    expect(url.startsWith("http")).toBe(true);
  });

  it("absoluteUrl joins site URL with path", () => {
    expect(absoluteUrl("/room/ics-1/")).toContain("/room/ics-1/");
  });

  it("ogCardPath encodes title, subtitle, and kicker", () => {
    const path = ogCardPath({
      title: "Physical Sciences Building",
      subtitle: "34 rooms, 120 classes",
      kicker: "Building at UPLB",
    });
    const params = new URL(path, "https://example.test").searchParams;
    expect(path.startsWith("/og.png?")).toBe(true);
    expect(params.get("t")).toBe("Physical Sciences Building");
    expect(params.get("s")).toBe("34 rooms, 120 classes");
    expect(params.get("k")).toBe("Building at UPLB");
  });

  it("ogCardPath omits empty subtitle and kicker", () => {
    const params = new URL(
      ogCardPath({ title: "PhySci" }),
      "https://example.test",
    ).searchParams;
    expect(params.get("t")).toBe("PhySci");
    expect(params.has("s")).toBe(false);
    expect(params.has("k")).toBe(false);
  });
});
