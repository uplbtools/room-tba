import { fireEvent, render, screen } from "@testing-library/svelte";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import SuggestionsPage from "./SuggestionsPage.svelte";

const summaries: Record<string, object> = {
  1: {
    entityLabel: "Photo of IRNR Building",
    status: "needs_changes",
    adminNote: "It’s a bit dark.",
  },
  2: { entityLabel: "Student Union Canteen", status: "pending" },
  3: { entityLabel: "BALH 1", status: "approved" },
};

describe("SuggestionsPage", () => {
  const fetchMock = vi.fn(async (url: string) =>
    url.endsWith("/withdraw")
      ? new Response("{}")
      : new Response(
          JSON.stringify({ proposal: summaries[url.split("/")[3] ?? ""] }),
        ),
  );
  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
    localStorage.clear();
  });
  afterEach(() => vi.unstubAllGlobals());

  const show = () => render(SuggestionsPage, { props: { onclose: () => {} } });
  const keep = (ids: number[]) =>
    localStorage.setItem(
      "room-tba-proposal-refs",
      JSON.stringify(
        ids.map((id) => ({
          id,
          entityType: "building",
          entityId: id,
          status: "pending",
          sentAt: Date.now(),
        })),
      ),
    );

  test("nothing sent yet points to ways to help", async () => {
    show();
    expect(await screen.findByText("Nothing here yet")).toBeVisible();
    expect(
      screen.getByRole("button", { name: "See ways to help" }),
    ).toBeVisible();
  });

  test("lists what waits, what needs changes and what is on the map", async () => {
    keep([1, 2, 3]);
    show();
    expect(
      await screen.findByRole("tab", { name: "In review, 2" }),
    ).toBeVisible();
    expect(screen.getByText("Editor: “It’s a bit dark.”")).toBeVisible();
    expect(screen.getByText("Waiting for review, sent today")).toBeVisible();
    await fireEvent.click(screen.getByRole("tab", { name: "Approved" }));
    expect(screen.getByText("BALH 1")).toBeVisible();
  });

  test("taking one back asks first", async () => {
    keep([2]);
    show();
    await fireEvent.click(
      await screen.findByRole("button", {
        name: "Take back Student Union Canteen",
      }),
    );
    expect(
      screen.getByRole("heading", { name: "Take this back?" }),
    ).toBeVisible();
    await fireEvent.click(screen.getByRole("button", { name: "Take it back" }));
    expect(await screen.findByText("Nothing here yet")).toBeVisible();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/proposals/2/withdraw",
      expect.anything(),
    );
  });
});
