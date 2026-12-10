import { test, expect } from '@playwright/test';
import { waitForAppBoot } from '../helpers/app';
import { loginAsAdmin, logout } from '../helpers/auth';
import { openEntityEditor } from '../helpers/editor';
import { searchAndSelect } from '../helpers/search';

test.describe('college and division edits', () => {
	test.beforeEach(async ({ page }) => {
		await page.goto('/');
		await waitForAppBoot(page);
		await loginAsAdmin(page);
	});

	test.afterEach(async ({ page }) => {
		await logout(page);
	});

	test('admin opens college panel', async ({ page }) => {
		await searchAndSelect(page, 'E2E College', /E2E College/i);
		await openEntityEditor(page);
		await expect(page.getByLabel(/college name/i)).toBeEnabled();
	});

	test('admin opens division panel', async ({ page }) => {
		await searchAndSelect(page, 'E2E Division', /E2E Division/i);
		await openEntityEditor(page);
		await expect(page.getByLabel(/division name/i)).toBeEnabled();
	});
});
