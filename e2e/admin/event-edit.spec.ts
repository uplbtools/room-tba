import { test } from '@playwright/test';
import { waitForAppBoot } from '../helpers/app';
import { loginAsAdmin, logout } from '../helpers/auth';
import { fillAndSaveEditorField, openEntityEditor } from '../helpers/editor';
import { openEvent } from '../helpers/search';

test.describe('event edit', () => {
	test.beforeEach(async ({ page }) => {
		await page.goto('/');
		await waitForAppBoot(page);
		await loginAsAdmin(page);
	});

	test.afterEach(async ({ page }) => {
		await logout(page);
	});

	test('admin can edit event description', async ({ page }) => {
		await openEvent(page);
		await openEntityEditor(page);
		await fillAndSaveEditorField(page, 'event-description', `E2E event description ${Date.now()}`);
	});
});
