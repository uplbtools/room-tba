import { expect, type Page } from '@playwright/test';

export async function openEntityEditor(page: Page) {
	await page.getByRole('button', { name: 'Suggest an edit' }).click();
	await expect(page.getByRole('button', { name: 'Submit', exact: true })).toBeVisible({
		timeout: 10_000
	});
}

export async function fillAndSaveEditorField(page: Page, inputId: string, value: string) {
	const input = page.locator(`#${inputId}`);
	await expect(input).toBeVisible({ timeout: 10_000 });
	await input.fill(value);
	await page.getByRole('button', { name: 'Submit', exact: true }).click();
	await expect(page.getByText('Saved.')).toBeVisible({ timeout: 20_000 });
}
