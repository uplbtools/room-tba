import { fireEvent, render, screen } from "@testing-library/svelte";
import { beforeEach, describe, expect, test } from "vitest";
import BuildingRooms from "@ui/controls/BuildingRooms.svelte";
import { queryStore } from "@lib/store.svelte";
import type { RoomData } from "@lib/types";

const rooms = Array.from(
  { length: 8 },
  (_, i) => ({ id: i + 1, code: `PS ${i + 1}`, floor: 2 }) as RoomData,
);
const busy = (roomId: number, schedule: string) => ({
  roomId,
  courseCode: "CHEM 19",
  section: "T",
  type: "LEC",
  schedule: [schedule],
});
// Monday, 9:30 AM in Manila.
const now = new Date("2026-07-27T01:30:00Z");
const classes = [busy(1, "M 09:00AM-10:00AM"), busy(2, "M 01:00PM-02:00PM")];

const roomNames = () =>
  screen
    .getAllByRole("listitem")
    .map((row) => row.querySelector(".title")?.textContent);

describe("BuildingRooms", () => {
  beforeEach(() => queryStore.clearQuery());

  test("says what is on in each room, and the rest append in place", async () => {
    render(BuildingRooms, { props: { rooms, classes, now } });

    expect(screen.getByText("CHEM 19 T until 10:00 AM")).toBeTruthy();
    expect(screen.getByText("No class until 1:00 PM")).toBeTruthy();
    expect(roomNames()).toHaveLength(6);
    await fireEvent.click(
      screen.getByRole("button", { name: "See all 8 rooms" }),
    );
    expect(roomNames()).toHaveLength(8);
  });

  test("No class now hides busy rooms and puts the longest free first", async () => {
    render(BuildingRooms, { props: { rooms, classes, now } });
    await fireEvent.click(
      screen.getByRole("button", { name: "No class now, 7" }),
    );
    await fireEvent.click(
      screen.getByRole("button", { name: "See all 7 rooms" }),
    );
    expect(roomNames()).not.toContain("PS 1");
    expect(roomNames().at(-1)).toBe("PS 2");
  });

  test("search finds rooms past the first rows and opens one", async () => {
    render(BuildingRooms, { props: { rooms, classes, now } });
    await fireEvent.input(screen.getByLabelText("Find a room here"), {
      target: { value: "ps 8" },
    });
    expect(roomNames()).toEqual(["PS 8"]);
    await fireEvent.click(screen.getByRole("button", { name: /PS 8/ }));
    expect(queryStore.category).toBe("room");
    expect(queryStore.queryValue).toBe("PS 8");
  });

  test("without schedules it lists rooms and claims nothing", () => {
    render(BuildingRooms, { props: { rooms, classes: null, now } });
    expect(screen.queryByRole("button", { name: /No class now/ })).toBeNull();
    expect(screen.queryByText(/From class schedules/)).toBeNull();
  });
});
