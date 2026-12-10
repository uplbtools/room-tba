import { test, expect } from '@playwright/test';
import { waitForAppBoot } from '../helpers/app';
import { loginAsAdmin, logout } from '../helpers/auth';
import { fillAndSaveEditorField, openEntityEditor } from '../helpers/editor';
import { openRoom } from '../helpers/search';
import { countEditorHistory } from '../helpers/db';

test.describe('editor history', () => {
	test('room save creates editor_history row', async ({ page }) => {
		await page.goto('/');
		await waitForAppBoot(page);
		await loginAsAdmin(page);
		await openRoom(page);

		const before = (await countEditorHistory('room', 1)) ?? 0;
		await openEntityEditor(page);
		await fillAndSaveEditorField(page, 'room-directions', `History test ${Date.now()}`);
		await expect
			.poll(async () => (await countEditorHistory('room', 1)) ?? 0, { timeout: 10_000 })
			.toBeGreaterThan(before);
		await logout(page);
	});
});
