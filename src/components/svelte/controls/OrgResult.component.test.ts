import { render } from "@testing-library/svelte";
import { beforeEach, describe, expect, test } from "vitest";
import OrgResultHost from "@test/components/OrgResultHost.svelte";
import { loadedAppContext } from "@test/fixtures/app-context";
import { adminAuthStore, queryStore } from "@lib/store.svelte";

describe("OrgResult", () => {
  beforeEach(() => {
    adminAuthStore.isLoggedIn = false;
    adminAuthStore.canPublish = false;
    queryStore.hydrateQuery({
      type: "result",
      category: "organization",
      value: "CAS College Secretary (CAS-OCS)",
    });
  });

  test("renders description above location details and last updated", () => {
    const data = {
      ...loadedAppContext({
        buildings: [
          {
            id: 6,
            buildingName: "CAS Main Building",
            lat: 14.1649,
            lon: 121.2411,
            buildingType: "non-admin",
            directions: null,
            imageUrl: null,
            crFacilities: null,
            streetViewPanoId: null,
            streetViewCaptured: null,
            streetViewDistanceM: null,
            streetViewCheckedAt: null,
            photos: [],
            version: 1,
            updatedAt: "2026-12-01T00:00:00Z",
          },
        ],
      }),
      organizations: [
        {
          id: 280,
          name: "CAS College Secretary (CAS-OCS)",
          category: "unit",
          buildingId: 6,
          roomId: null,
          lat: null,
          lon: null,
          description: "Handles: CAS Form 5, overload, LOA, shifting.",
          bio: null,
          orgType: null,
          establishedYear: null,
          memberCount: null,
          websiteLink: "https://cas.uplb.edu.ph/cas-ocs/",
          facebookLink: null,
          email: "casocs.uplb@up.edu.ph",
          imageUrl: null,
          version: 2,
          updatedAt: "2026-12-02T00:00:00Z",
        },
      ],
    };

    const view = render(OrgResultHost, { props: { data } });
    const desc = view.getByText(/Handles: CAS Form 5/i);
    const buildingLink = view.getByRole("button", {
      name: /CAS Main Building/i,
    });
    const website = view.getByRole("link", { name: /website/i });
    const updated = view.getByText(/Last updated:/i);

    expect(
      desc.compareDocumentPosition(buildingLink) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      desc.compareDocumentPosition(website) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      website.compareDocumentPosition(updated) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      view.getByRole("button", { name: /close organization details/i }),
    ).toBeVisible();
  });
});
