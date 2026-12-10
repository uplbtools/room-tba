import { expect, test } from '@playwright/test';
import { suppressLandingModal } from '../helpers/app';

test.describe('transit stop deep link', () => {
	test('stop page opens from a deep link with its route link', async ({ page }) => {
		await suppressLandingModal(page);
		await page.goto('/map/transit/e2e-route/1');

		await expect(page.getByRole('heading', { name: 'E2E Stop' })).toBeVisible({
			timeout: 30_000
		});
		await expect(page.getByText('E2E jeepney stop')).toBeVisible();
	});

	test('one tap reports a jeep at the stop', async ({ page }) => {
		await suppressLandingModal(page);
		await page.goto('/map/transit/e2e-route/1');

		const reports = page.getByRole('region', { name: 'Jeep reports' });
		await expect(reports).toBeVisible({ timeout: 30_000 });
		await expect(reports.getByText('No recent reports').first()).toBeVisible();

		await reports.getByRole('button', { name: 'Jeep is here: E2E Route' }).click();
		await expect(page.getByText('Thanks, we got your report.')).toBeVisible();
		await expect(reports.getByText('Last jeep reported just now')).toBeVisible();
		await expect(reports.getByRole('button', { name: 'Jeep is here: E2E Route' })).toBeDisabled();
	});
});
