import { fireEvent, render, screen } from "@testing-library/svelte";
import { beforeEach, describe, expect, test, vi } from "vitest";
import AnnouncementBar from "./AnnouncementBar.svelte";
import { announcementsStore, modalStore } from "@lib/store.svelte";
import type { AnnouncementData } from "@lib/types";

const row = (
  id: number,
  severity: string,
  title: string,
  startsOn = "2024-05-01 08:00:00",
): AnnouncementData =>
  ({
    id,
    title,
    body: "Details in the panel.",
    severity,
    startsOn,
    endsOn: null,
    linkUrl: null,
    author: null,
    createdAt: "2024-05-01 08:00:00",
    version: 1,
    updatedAt: "2024-05-01 08:00:00",
  }) as AnnouncementData;

describe("AnnouncementBar", () => {
  beforeEach(() => {
    localStorage.clear();
    announcementsStore.hydrate();
    announcementsStore.items = [];
  });

  test("critical notices show without opening the panel; info ones do not", () => {
    announcementsStore.items = [row(1, "info", "Just so you know")];
    const { unmount } = render(AnnouncementBar);
    expect(screen.queryByRole("alert")).toBe(null);
    unmount();

    announcementsStore.items = [row(2, "critical", "Search is down")];
    render(AnnouncementBar);
    expect(screen.getByRole("alert")).toHaveTextContent("Search is down");
  });

  test("dismissing hides the bar", async () => {
    announcementsStore.items = [row(3, "critical", "Search is down")];
    render(AnnouncementBar);

    await fireEvent.click(
      screen.getByRole("button", { name: /dismiss announcement/i }),
    );
    expect(screen.queryByRole("alert")).toBe(null);
  });

  test("an update shows once per browser and a newer one shows again", async () => {
    announcementsStore.items = [
      row(4, "update", "2nd semester schedules are in"),
    ];
    const first = render(AnnouncementBar);
    expect(screen.getByRole("status")).toHaveTextContent(
      "2nd semester schedules are in",
    );
    await fireEvent.click(
      screen.getByRole("button", { name: /dismiss announcement/i }),
    );
    expect(screen.queryByRole("status")).toBe(null);
    first.unmount();

    announcementsStore.hydrate();
    render(AnnouncementBar);
    expect(screen.queryByRole("status")).toBe(null);

    announcementsStore.items = [
      row(5, "update", "Midyear schedules are in", "2024-06-01 08:00:00"),
      row(4, "update", "2nd semester schedules are in"),
    ];
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Midyear schedules are in",
    );
  });

  test("critical wins over an update", () => {
    announcementsStore.items = [
      row(6, "update", "New schedules", "2024-06-01 08:00:00"),
      row(7, "critical", "Search is down"),
    ];
    render(AnnouncementBar);
    expect(screen.getByRole("alert")).toHaveTextContent("Search is down");
    expect(screen.queryByRole("status")).toBe(null);
  });

  test("Details opens the announcements panel", async () => {
    const open = vi.spyOn(modalStore, "openModal");
    announcementsStore.items = [row(8, "update", "New schedules")];
    render(AnnouncementBar);
    await fireEvent.click(screen.getByRole("button", { name: "Details" }));
    expect(open).toHaveBeenCalledWith("announcements");
    open.mockRestore();
  });
});
