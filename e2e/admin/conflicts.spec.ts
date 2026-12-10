import { test, expect } from '@playwright/test';
import { waitForAppBoot } from '../helpers/app';
import { loginAsAdmin, logout } from '../helpers/auth';
import { openEntityEditor } from '../helpers/editor';
import { openRoom } from '../helpers/search';
import { bumpEntityVersion } from '../helpers/db';

test.describe('conflict handling', () => {
	test('stale room save surfaces conflict', async ({ page }) => {
		await page.goto('/');
		await waitForAppBoot(page);
		await loginAsAdmin(page);
		await openRoom(page);

		await bumpEntityVersion('rooms', 1);

		await openEntityEditor(page);
		await page.locator('#room-directions').fill(`Conflict test ${Date.now()}`);
		await page.getByRole('button', { name: 'Submit', exact: true }).click();
		await expect(page.getByText(/someone else changed this/i).first()).toBeVisible({
			timeout: 15_000
		});
		await logout(page);
	});
});
