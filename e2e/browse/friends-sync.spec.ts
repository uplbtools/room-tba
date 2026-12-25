import { expect, test, type Page } from "@playwright/test";
import { suppressLandingModal } from "../helpers/app";
import { E2E_FIXTURES } from "../../scripts/e2e-reset-db";

const SECRET_COURSE = "E2E 101";
const SECRET_ROOM = "SECRETROOM9";

const plan = (section: string, schedule: string[]) =>
  JSON.stringify({
    v: 1,
    plans: [
      {
        id: "p1",
        label: "Mine",
        termId: E2E_FIXTURES.termId,
        sections: [
          {
            courseCode: SECRET_COURSE,
            section,
            type: "LEC",
            schedule,
            roomCode: SECRET_ROOM,
            courseTitle: "E2E Course",
          },
        ],
      },
    ],
    activePlanIdByTerm: { [E2E_FIXTURES.termId]: "p1" },
  });

const seedPlan = (page: Page, section: string, schedule: string[]) =>
  page.addInitScript(([key, value]) => localStorage.setItem(key, value), [
    "room-tba-planner",
    plan(section, schedule),
  ] as const);

const freeAt8 = (page: Page, free: number) =>
  page.getByRole("button", {
    name: new RegExp(`^Mon 8 to 8:30 AM, ${free} of 2 free`),
  });

test.describe("friends schedules", () => {
  test("a changed plan reaches another browser and busy-only members show no classes", async ({
    browser,
  }) => {
    const bodies: string[] = [];
    const owner = await (await browser.newContext()).newPage();
    const guest = await (await browser.newContext()).newPage();
    for (const page of [owner, guest]) {
      await suppressLandingModal(page);
      page.on("response", async (res) => {
        if (res.url().includes("/api/planner-groups"))
          bodies.push(await res.text().catch(() => ""));
      });
    }
    await seedPlan(owner, "C", ["TTh 10:00AM-11:00AM"]);

    await owner.goto("/planner/friends");
    await owner.getByLabel("Group name").fill("E2E block");
    await owner.getByLabel("Your name").fill("Owner");
    await owner.getByRole("button", { name: "Start group" }).click();
    await owner.waitForURL(/\/planner\/friends\/[a-z0-9_-]{12}\/?$/);

    await guest.goto(owner.url());
    await guest.getByLabel("Your name").fill("Guest");
    await guest.getByRole("button", { name: "Join group" }).click();
    await expect(freeAt8(guest, 2)).toBeVisible();

    await seedPlan(owner, "AB", ["MWF 08:00AM-09:00AM"]);
    await owner.reload();
    await expect(freeAt8(owner, 1)).toBeVisible();
    await guest.reload();
    await expect(freeAt8(guest, 1)).toBeVisible();

    const seen = bodies.join("\n");
    expect(seen).toContain("Owner");
    expect(seen).not.toContain(SECRET_COURSE);
    expect(seen).not.toContain(SECRET_ROOM);
  });
});
