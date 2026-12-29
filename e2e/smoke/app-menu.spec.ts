import { test, expect } from '@playwright/test';
import { waitForAppBoot } from '../helpers/app';
import { openAppMenu } from '../helpers/map-tools';

test.describe('You', () => {
	test('exposes the sign in and community entries', async ({ page }) => {
		await page.goto('/');
		await waitForAppBoot(page);

		const menu = await openAppMenu(page);
		await expect(menu.getByRole('button', { name: 'Contributor sign in' })).toBeVisible();
	});

	for (const width of [320, 768, 1280]) {
		test(`opens feedback without scrolling at ${width}px`, async ({ page }) => {
			await page.setViewportSize({ width, height: 720 });
			await page.goto('/');
			await waitForAppBoot(page);
			await expect(page.locator('.maplibregl-canvas')).toBeVisible();
			const menu = await openAppMenu(page);
			const entry = menu.getByRole('button', { name: 'Send feedback' });
			await expect(entry).toBeInViewport({ ratio: 1 });
			await entry.focus();
			await entry.press('Enter');
			await expect(page.getByRole('dialog', { name: 'Send feedback' })).toBeVisible();
		});
	}

	// waits on: a Leaderboard entry in the menu
	test.fixme('opens the contributor leaderboard', async ({ page }) => {
		await page.goto('/');
		await waitForAppBoot(page);

		const menu = await openAppMenu(page);
		await menu.getByRole('button', { name: /leaderboard/i }).click();
		await expect(page.getByRole('dialog', { name: 'Contributor leaderboard' })).toBeVisible();
	});

	test("What's new opens the full changelog in one click", async ({ page }) => {
		await page.goto('/');
		await waitForAppBoot(page);

		const menu = await openAppMenu(page);
		await menu.getByRole('button', { name: /what's new/i }).click();
		const modal = page.locator('.changelog-modal');
		await expect(modal).toBeVisible();

		// The changelog content itself must render in the modal — no second
		// "Full changelog" click (#5). Expect several release headings.
		const versions = modal.getByRole('heading', { level: 3 });
		await expect(versions.first()).toHaveText(/^v\d+\.\d+\.\d+/);
		expect(await versions.count()).toBeGreaterThan(1);
	});

	test('keeps live presence in the footer, never as a placeholder', async ({ page }) => {
		await page.goto('/');
		await waitForAppBoot(page);
		const menu = await openAppMenu(page);

		// Hidden until someone besides you is online ("--" and "1 online" read
		// as a dead app); when shown it is a status line in the footer, not the
		// first row.
		await expect(menu.getByText('--', { exact: true })).toHaveCount(0);
		const counters = menu.locator('.online-counter');
		await expect(counters).toHaveCount(
			await menu.locator('.app-menu__footer .online-counter').count()
		);
		if ((await counters.count()) > 0) {
			await expect(counters).toHaveRole('status');
			await expect(counters).toHaveText(/\d+ people online now/);
		}
	});

	// waits on: a Settings screen in the menu
	test.fixme('Settings pushes inside You with a back arrow', async ({ page }) => {
		await page.goto('/');
		await waitForAppBoot(page);

		const menu = await openAppMenu(page);
		await menu.getByRole('button', { name: 'Settings', exact: true }).click();
		await expect(menu.getByRole('heading', { name: 'Settings' })).toBeVisible();
		await menu.getByRole('button', { name: 'Back' }).click();
		await expect(menu.getByRole('heading', { name: 'You' })).toBeVisible();
	});

	test('offline downloads sit in the menu', async ({ page }) => {
		await page.goto('/');
		await waitForAppBoot(page);

		const menu = await openAppMenu(page);
		const toggle = menu.getByRole('button', { name: /offline/i });
		await toggle.click();
		await expect(page.getByRole('button', { name: /download campus map/i })).toBeVisible();
	});
});
