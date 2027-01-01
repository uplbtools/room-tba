import { fireEvent, render, screen } from "@testing-library/svelte";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import BuildingPhoto from "@ui/controls/BuildingPhoto.svelte";
import { resetStreetViewLookupCache } from "@lib/street-view-lookup";

// "building:Veterinary Teaching Hospital" ships in the committed manifest (three Street View
// headings plus Commons photos), so the real manifest is the fixture. Street
// View stays off: PUBLIC_GOOGLE_MAPS_API_KEY is not set in vitest, which is
// also the keyless production behavior the gallery must survive.
const VET_HOSPITAL = {
  name: "Veterinary Teaching Hospital",
  lat: 14.1617660159005,
  lon: 121.241457649492,
  panoId: "pano",
};

// Photos load once they scroll into view; here they all count as seen.
beforeEach(() => {
  vi.stubGlobal("IntersectionObserver", undefined);
});

describe("BuildingPhoto", () => {
  test("renders nothing when no source has an image", () => {
    const { container } = render(BuildingPhoto, {
      props: { name: "Ghost Hall", panoId: null },
    });
    expect(container.querySelector("img")).toBeNull();
  });

  test("says so when there is no photo, only where asked", () => {
    const { rerender } = render(BuildingPhoto, {
      props: { name: "Ghost Hall", panoId: null, showEmpty: true },
    });
    expect(screen.getByText("No photo yet")).toBeTruthy();
    // No upload for this person, so no button that leads nowhere.
    expect(screen.queryByRole("button")).toBeNull();
    void rerender({ name: "Ghost Hall", panoId: null, showEmpty: false });
  });

  test("shows every photo, each opening the viewer at itself", async () => {
    render(BuildingPhoto, {
      props: {
        ...VET_HOSPITAL,
        imageUrl: "https://r2.example/freedom-park.jpg",
      },
    });

    const photos = screen.getAllByRole("button", {
      name: /photo \d+ of \d+ full screen/,
    });
    expect(photos.length).toBeGreaterThan(1);
    // Contributor photo first.
    expect(photos[0]?.querySelector("img")?.src).toContain("r2.example");

    await fireEvent.click(photos[1] as HTMLElement);
    expect(
      await screen.findByText(new RegExp(`, 2 of ${photos.length}$`)),
    ).toBeTruthy();
    // No Street View without a key, so this is a Commons photo, credited.
    const credit = screen.getByRole("link", { hidden: true });
    expect(credit.getAttribute("href")).toContain("commons.wikimedia.org");

    // Previous twice wraps around to the last photo.
    const prev = screen.getByRole("button", {
      name: "Previous photo",
      hidden: true,
    });
    await fireEvent.click(prev);
    await fireEvent.click(prev);
    expect(
      screen.getByText(new RegExp(`, ${photos.length} of ${photos.length}$`)),
    ).toBeTruthy();
  });

  test("the grid lists every credit under the photos", () => {
    render(BuildingPhoto, { props: { ...VET_HOSPITAL, layout: "grid" } });
    expect(screen.getAllByRole("link").length).toBeGreaterThan(0);
  });

  test("tapping the photo opens a full-screen viewer that can be closed", async () => {
    render(BuildingPhoto, {
      props: {
        name: "Ghost Hall",
        panoId: null,
        imageUrl: "https://r2.example/ghost.jpg",
      },
    });

    const trigger = screen.getByRole("button", {
      name: /view ghost hall photo full screen/i,
    });
    await fireEvent.click(trigger);
    const close = await screen.findByRole("button", {
      name: /close photo viewer/i,
      hidden: true,
    });
    expect(close).toBeTruthy();
    await fireEvent.click(close);
    await vi.waitFor(() =>
      expect(
        screen.queryByRole("button", {
          name: /close photo viewer/i,
          hidden: true,
        }),
      ).toBeNull(),
    );
  });

  test("Esc in the viewer does not reach the app's window Esc handler", async () => {
    render(BuildingPhoto, {
      props: {
        name: "Ghost Hall",
        panoId: null,
        imageUrl: "https://r2.example/ghost.jpg",
      },
    });
    await fireEvent.click(
      screen.getByRole("button", {
        name: /view ghost hall photo full screen/i,
      }),
    );
    const dialog = document.querySelector(
      "dialog.building-photo__viewer",
    ) as HTMLElement;
    const windowKey = vi.fn();
    window.addEventListener("keydown", windowKey);
    try {
      await fireEvent.keyDown(dialog, { key: "Escape" });
      expect(windowKey).not.toHaveBeenCalled();
      // Other keys still travel as usual.
      await fireEvent.keyDown(dialog, { key: "a" });
      expect(windowKey).toHaveBeenCalledTimes(1);
    } finally {
      window.removeEventListener("keydown", windowKey);
    }
  });

  test("dorm, place and org cards read their own manifest kind", () => {
    // Committed manifest entries with Commons photos (Street View is off
    // without a key in vitest).
    const { unmount } = render(BuildingPhoto, {
      props: { kind: "place", name: "Church Among the Palms" },
    });
    const churchSrc =
      screen
        .getByRole("img", { name: /Church Among the Palms.*Commons/i })
        .getAttribute("src") ?? "";
    expect(new URL(churchSrc).hostname.endsWith(".wikimedia.org")).toBe(true);
    unmount();

    render(BuildingPhoto, {
      props: { kind: "organization", name: "UP Open University (UPOU)" },
    });
    expect(screen.getByRole("img", { name: /UPOU.*Commons/i })).toBeTruthy();
  });

  test("a name under the wrong kind finds nothing", () => {
    const { container } = render(BuildingPhoto, {
      props: { kind: "dorm", name: "Church Among the Palms" },
    });
    expect(container.querySelector("img")).toBeNull();
  });
});

describe("BuildingPhoto runtime Street View", () => {
  // A food spot with coordinates but no manifest entry.
  const CANTEEN = {
    kind: "place" as const,
    name: "Test Canteen",
    lat: 14.165,
    lon: 121.242,
  };

  function stubMetadata(body: unknown) {
    vi.stubEnv("PUBLIC_GOOGLE_MAPS_API_KEY", "test-google-key-123");
    const fetchMock = vi.fn(
      async (_url: string) =>
        new Response(JSON.stringify(body), { status: 200 }),
    );
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  }

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    resetStreetViewLookupCache();
    localStorage.clear();
  });

  test("shows the confirmed pano aimed at the place, with Google credit", async () => {
    const fetchMock = stubMetadata({
      status: "OK",
      pano_id: "canteen-pano",
      location: { lat: 14.1645, lng: 121.242 },
      date: "2024-03",
      copyright: "© Google",
    });
    render(BuildingPhoto, { props: CANTEEN });

    const img = await screen.findByRole("img", {
      name: "Street View of Test Canteen",
    });
    const url = new URL(img.getAttribute("src") ?? "");
    expect(url.searchParams.get("pano")).toBe("canteen-pano");
    // Pano is south of the canteen, so the camera faces north.
    expect(url.searchParams.get("heading")).toBe("0");
    // The viewer's one credit line: what it is and when it was taken.
    // "© Google" already sits inside the image.
    await fireEvent.click(
      screen.getByRole("button", { name: /photo full screen/ }),
    );
    expect(screen.getByText(/Street View\s*, March 2024/)).toBeTruthy();
    expect(screen.queryByText(/©/)).toBeNull();
    const open = screen.getByRole("link", {
      name: "Open in Street View",
      hidden: true,
    });
    expect(open.getAttribute("href")).toContain("map_action=pano");
    expect(open.getAttribute("href")).toContain("pano=canteen-pano");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain(
      "/streetview/metadata",
    );
  });

  test("no coverage renders nothing, never the grey tile", async () => {
    const fetchMock = stubMetadata({ status: "ZERO_RESULTS" });
    const { container } = render(BuildingPhoto, { props: CANTEEN });
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    await Promise.resolve();
    expect(container.querySelector("img")).toBeNull();
  });

  test("manifest entries skip the request", () => {
    const fetchMock = stubMetadata({ status: "OK", pano_id: "x" });
    render(BuildingPhoto, {
      props: { kind: "place", name: "Church Among the Palms", lat: 1, lon: 1 },
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
