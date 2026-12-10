import { test, expect } from '@playwright/test';
import { loginViaApi } from '../helpers/auth';
import { E2E_FIXTURES } from '../../scripts/e2e-reset-db';

// /admin redirects to the staff home at /map/admin. Contributors request
// editor access from Account settings.
test.describe('admin landing page', () => {
	// waits on: roles explainer and no-store caching on the staff home
	test.fixme('signed out: roles explainer, sign-in link, never cached', async ({
		page,
		request
	}) => {
		const res = await request.get('/admin', { maxRedirects: 0 });
		expect(res.status()).toBe(200);
		expect(res.headers()['cache-control']).toContain('no-store');

		await page.goto('/admin');
		await expect(page.getByRole('heading', { name: 'Editing Room TBA' })).toBeVisible();
		await expect(page.getByText('Who can do what')).toBeVisible();
		await expect(page.getByRole('link', { name: 'Sign in' })).toHaveAttribute(
			'href',
			'/?editor=login'
		);
	});

	// waits on: staff home tables (admin_audit_log, notification_outbox) in the migrations
	test.fixme('admin: staff home with review queue, accounts and audit log', async ({ page }) => {
		await page.goto('/');
		await loginViaApi(page, E2E_FIXTURES.users.admin);
		await page.goto('/admin');
		await expect(page).toHaveURL(/\/map\/admin$/);
		await expect(page.getByRole('heading', { name: 'Staff home' })).toBeVisible();
		await expect(page.getByTestId('pending-reviews')).toBeVisible();
		await expect(page.getByRole('link', { name: 'Open review queue' })).toHaveAttribute(
			'href',
			'/map/admin/suggestions'
		);
		await expect(page.getByRole('button', { name: 'Manage users' })).toBeVisible();
		await expect(page.getByRole('link', { name: 'Audit log' })).toBeVisible();
		await page.getByRole('link', { name: 'Open review queue' }).click();
		await expect(page.getByRole('region', { name: 'Edit proposals review queue' })).toBeVisible({
			timeout: 20_000
		});
	});

	// waits on: the /?review=1 deep link
	test.fixme('admin: the review queue deep link opens the queue on the map', async ({ page }) => {
		await page.goto('/');
		await loginViaApi(page, E2E_FIXTURES.users.admin);
		await page.goto('/?review=1');
		await expect(page.getByRole('region', { name: 'Edit proposals review queue' })).toBeVisible({
			timeout: 20_000
		});
	});

	// waits on: editor_access_requests table in the migrations
	test.fixme('contributor: requests editor access in the app', async ({ page }) => {
		await page.goto('/');
		await loginViaApi(page, E2E_FIXTURES.users.contributor);
		await page.getByRole('button', { name: 'Account', exact: true }).click();
		const pending = page.getByText(/Your request is with the admins/);
		const box = page.getByLabel('What would you like to edit?');
		await expect(pending.or(box)).toBeVisible();
		if (await box.isVisible()) {
			await box.fill('Rooms in the CEM building and their schedules.');
			await page.getByRole('button', { name: 'Request editor access' }).click();
		}
		await expect(pending).toBeVisible();
	});
});
