import { expect, test, type Page } from '@playwright/test';
import { suppressLandingModal } from '../helpers/app';
import { E2E_FIXTURES } from '../../scripts/e2e-reset-db';

const SECRET_COURSE = 'E2E 101';
const SECRET_ROOM = 'SECRETROOM9';

const plan = (section: string, schedule: string[]) =>
	JSON.stringify({
		v: 1,
		plans: [
			{
				id: 'p1',
				label: 'Mine',
				termId: E2E_FIXTURES.termId,
				sections: [
					{
						courseCode: SECRET_COURSE,
						section,
						type: 'LEC',
						schedule,
						roomCode: SECRET_ROOM,
						courseTitle: 'E2E Course'
					}
				]
			}
		],
		activePlanIdByTerm: { [E2E_FIXTURES.termId]: 'p1' }
	});

const seedPlan = (page: Page, section: string, schedule: string[]) =>
	page.addInitScript(
		([key, value]) => localStorage.setItem(key, value),
		['room-tba-planner', plan(section, schedule)]
	);

const freeAt8 = (page: Page, free: number) =>
	page.getByRole('button', { name: new RegExp(`^Mon 8 to 8:30 AM, ${free} of 2 free`) });

test.describe('friends schedule sync', () => {
	test('a changed schedule reaches another browser and busy-only members show no classes', async ({
		browser
	}) => {
		const bodies: string[] = [];
		const owner = await (await browser.newContext()).newPage();
		const guest = await (await browser.newContext()).newPage();
		for (const page of [owner, guest]) {
			await suppressLandingModal(page);
			page.on('response', async (res) => {
				if (res.url().includes('/_app/remote/')) bodies.push(await res.text().catch(() => ''));
			});
		}
		await seedPlan(owner, 'C', ['TTh 10:00AM-11:00AM']);

		await owner.goto('/map/planner/friends');
		await owner.locator('input[name^="groupName"]').fill('E2E block');
		await owner.locator('input[name^="name"]').fill('Owner');
		await owner.getByRole('button', { name: /start group/i }).click();
		await owner.waitForURL(/\/map\/planner\/friends\/[a-z0-9_-]{12}$/);

		await guest.goto(owner.url());
		await guest.locator('input[name^="name"]').fill('Guest');
		await guest.getByRole('button', { name: /join group/i }).click();
		await expect(
			guest.getByRole('list', { name: 'People in this group' }).getByText('Owner')
		).toBeVisible();
		await expect(freeAt8(guest, 2)).toBeVisible();

		await seedPlan(owner, 'AB', ['MWF 08:00AM-09:00AM']);
		await owner.reload();
		await expect(freeAt8(owner, 1)).toBeVisible();
		await guest.reload();
		await expect(freeAt8(guest, 1)).toBeVisible();

		const seen = bodies.join('\n');
		expect(seen).toContain('Owner');
		expect(seen).not.toContain(SECRET_COURSE);
		expect(seen).not.toContain(SECRET_ROOM);
	});

	test('opening Friends from the planner replaces the planner panel', async ({ page }) => {
		await suppressLandingModal(page);
		const friendsLink = page.getByRole('link', { name: /^Friends/ });
		await expect(async () => {
			await page.goto('/map/planner');
			await expect(friendsLink).toBeVisible({ timeout: 8000 });
		}).toPass({ timeout: 60_000 });
		await friendsLink.click();
		await page.waitForURL(/\/map\/planner\/friends$/);
		await expect(page.getByRole('region', { name: 'Start a friends group' })).toBeVisible();
		await expect(page.getByRole('heading', { name: 'Class Planner' })).toHaveCount(0);
	});
});
