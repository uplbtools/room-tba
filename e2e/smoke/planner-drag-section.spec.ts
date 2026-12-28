import { expect, test, type Page } from '@playwright/test';
import { suppressLandingModal } from '../helpers/app';

async function waitForPlannerBoot(page: Page) {
	const shell = page.locator('#app-loading-shell');
	if ((await shell.count()) > 0) {
		await shell.waitFor({ state: 'detached', timeout: 120_000 });
	}
}

test('planner switches a section when a mouse drag ends on a target', async ({ page }) => {
	await suppressLandingModal(page);
	await page.addInitScript(() => {
		const plan = {
			id: 'e2e-planner-drag',
			label: 'Plan 1',
			termId: 1252,
			sections: [
				{
					courseCode: 'E2E 101',
					section: 'AB',
					type: 'LEC',
					schedule: ['MWF 08:00AM-09:00AM'],
					roomCode: null,
					courseTitle: 'E2E Course'
				}
			]
		};
		localStorage.setItem(
			'room-tba-planner',
			JSON.stringify({
				v: 1,
				plans: [plan],
				activePlanIdByTerm: { '1252': plan.id }
			})
		);
	});

	await page.goto('/planner?term=1252');
	await waitForPlannerBoot(page);

	const planner = page.getByRole('dialog', { name: 'Class Planner' });
	const source = planner.getByRole('button', { name: /E2E 101\s+Lec\s+AB/i }).first();
	await expect(source).toBeVisible();
	// The planner body scrolls on phones; bring the block above the fixed
	// bottom nav before measuring pointer coordinates.
	await source.scrollIntoViewIfNeeded();
	const sourceBox = await source.boundingBox();
	expect(sourceBox).not.toBeNull();

	await page.mouse.move(sourceBox!.x + sourceBox!.width / 2, sourceBox!.y + sourceBox!.height / 2);
	await page.mouse.down();
	await page.mouse.move(
		sourceBox!.x + sourceBox!.width / 2,
		sourceBox!.y + sourceBox!.height / 2 + 20,
		{ steps: 1 }
	);

	const target = planner.locator('[data-ghost="C"]').first();
	await expect(target).toBeVisible();
	const targetBox = await target.boundingBox();
	expect(targetBox).not.toBeNull();
	await page.mouse.move(targetBox!.x + targetBox!.width / 2, targetBox!.y + targetBox!.height / 2, {
		steps: 1
	});
	await page.mouse.up();

	await expect
		.poll(() =>
			page.evaluate(() => {
				const raw = localStorage.getItem('room-tba-planner');
				return raw ? JSON.parse(raw).plans[0]?.sections[0]?.section : null;
			})
		)
		.toBe('C');
});
