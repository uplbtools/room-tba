import { fireEvent, render, screen } from "@testing-library/svelte";
import { describe, expect, test } from "vitest";
import type { EventData } from "@lib/types";
import EventsListHost from "@test/components/EventsListHost.svelte";

function event(
  id: number,
  title: string,
  status: EventData["status"],
  startsAt: string,
): EventData {
  return {
    id,
    slug: `event-${id}`,
    title,
    status,
    imageUrl: null,
    occurrenceStartsAt: startsAt,
    occurrenceEndsAt: startsAt,
    locations: [],
    routes: [],
  } as unknown as EventData;
}

describe("EventsList", () => {
  test("what is on now and next comes first; the past is a tap away", async () => {
    render(EventsListHost, {
      props: {
        events: [
          event(1, "Old Fair", "past", "2026-08-01T10:00:00Z"),
          event(2, "Next Week Talk", "upcoming", "2026-10-14T10:00:00Z"),
          event(3, "Live Concert", "active", "2026-10-07T10:00:00Z"),
        ],
      },
    });
    const titles = () =>
      screen
        .getAllByRole("button", { name: /^Open .+ details$/ })
        .map((button) => button.getAttribute("aria-label"));
    expect(titles()).toEqual([
      "Open Live Concert details",
      "Open Next Week Talk details",
    ]);
    expect(screen.getByText(/^Happening now/)).toBeVisible();
    await fireEvent.click(screen.getByRole("button", { name: "Past" }));
    expect(titles()).toEqual(["Open Old Fair details"]);
  });

  test("says clearly when nothing is upcoming, and still offers the past", () => {
    render(EventsListHost, {
      props: {
        events: [event(1, "Old Fair", "past", "2026-08-01T10:00:00Z")],
      },
    });
    expect(
      screen.getByText("No upcoming campus events right now. Check back soon."),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Past" })).toBeVisible();
  });
});
