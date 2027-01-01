import { fireEvent, render, screen } from "@testing-library/svelte";
import { expect, test } from "vitest";
import { queryStore } from "@lib/store.svelte";
import type { ClassMapValue } from "@lib/types";
import {
  expectNoHorizontalOverflow,
  mountAtWidth,
} from "@test/layout-assertions";
import ClassRows from "./ClassRows.svelte";

const lecture: ClassMapValue = {
  id: 1,
  termId: 1252,
  roomId: null,
  courseCode: "CMSC 128",
  roomCode: null,
  section: "B",
  type: "LEC",
  schedule: ["TTh 10:00AM-11:00AM"],
  directions: null,
  courseTitle: "Software Engineering",
};

test("one row per section leads to its course, at 320px", async () => {
  mountAtWidth(320);
  const { container } = render(ClassRows, {
    classes: [
      lecture,
      {
        ...lecture,
        id: 2,
        courseCode: "CMSC 199",
        type: "THE",
        schedule: [],
        courseTitle: "Undergraduate Thesis",
      },
    ],
  });
  expectNoHorizontalOverflow(container);
  expect(screen.getByText(/TTh 10:00AM-11:00AM, room TBA$/)).toBeVisible();
  expect(screen.getByText(/no room needed$/)).toBeVisible();
  await fireEvent.click(screen.getByRole("button", { name: /^CMSC 128 B/ }));
  expect(queryStore.category).toBe("class");
  expect(queryStore.queryValue).toBe("CMSC 128");
  queryStore.clearQuery();
});
