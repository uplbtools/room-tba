import { test, expect } from '@playwright/test';
import { waitForAppBoot } from '../helpers/app';
import { loginAs, logout } from '../helpers/users';
import { fillAndSaveEditorField, openEntityEditor } from '../helpers/editor';
import { openRoom } from '../helpers/search';
import { E2E_FIXTURES } from '../../scripts/e2e-reset-db';
import { countEditorHistory } from '../helpers/db';

test.describe('multi-user edited_by', () => {
	test('admin and editor produce history entries', async ({ page }) => {
		await page.goto('/');
		await waitForAppBoot(page);

		const before = (await countEditorHistory('room', 1)) ?? 0;

		for (const username of [E2E_FIXTURES.users.admin, E2E_FIXTURES.users.editor]) {
			await loginAs(page, username);
			await openRoom(page);
			await openEntityEditor(page);
			await fillAndSaveEditorField(page, 'room-directions', `Multi-user ${username} ${Date.now()}`);
			await logout(page);
			await page.goto('/');
			await waitForAppBoot(page);
		}

		await expect
			.poll(async () => (await countEditorHistory('room', 1)) ?? 0, { timeout: 10_000 })
			.toBeGreaterThanOrEqual(before + 2);
	});
});
