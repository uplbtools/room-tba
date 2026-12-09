import { defineConfig } from '@playwright/test';

export default defineConfig({
	webServer: {
		command: 'npm run build && npm run preview',
		port: 4173,
		reuseExistingServer: !process.env.CI,
		timeout: 600_000
	},
	testMatch: '**/*.e2e.{ts,js}',
	retries: process.env.CI ? 1 : 0,
	workers: process.env.CI ? 1 : undefined
});
