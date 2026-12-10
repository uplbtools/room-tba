import { test, expect } from '@playwright/test';
import { waitForAppBoot } from '../helpers/app';
import { openCampusDirectory } from '../helpers/map-tools';
import { openRoom } from '../helpers/search';

test.describe('term and classes', () => {
	test.beforeEach(async ({ page }) => {
		await page.goto('/');
		await waitForAppBoot(page);
	});

	// waits on: term selector and room classes in the panel
	test.fixme('term selector visible', async ({ page }) => {
		await openCampusDirectory(page, 'classes');
		await expect(page.getByRole('heading', { name: 'Classes', exact: true }).first()).toBeVisible({
			timeout: 10_000
		});
		await expect(
			page.getByRole('button', { name: /E2E 2nd Sem|academic term/i }).first()
		).toBeVisible({
			timeout: 10_000
		});
	});

	// waits on: term selector and room classes in the panel
	test.fixme('room panel shows classes section for seeded room', async ({ page }) => {
		await openRoom(page);
		await expect(page.getByText(/E2E 101|E2E Course/i).first()).toBeVisible({
			timeout: 15_000
		});
	});
});
