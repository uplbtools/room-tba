import { defineConfig, devices } from '@playwright/test';

const baseURL = 'http://localhost:4173';

export default defineConfig({
	webServer: {
		command: 'npm run build && npm run preview',
		url: baseURL,
		reuseExistingServer: !process.env.CI,
		timeout: 600_000
	},
	testMatch: ['**/*.e2e.{ts,js}', 'e2e/**/*.spec.ts'],
	timeout: 90_000,
	fullyParallel: true,
	forbidOnly: Boolean(process.env.CI),
	retries: process.env.CI ? 1 : 0,
	workers: process.env.CI ? 1 : undefined,
	use: {
		baseURL,
		trace: 'on-first-retry',
		screenshot: 'only-on-failure',
		storageState: {
			cookies: [],
			origins: [{ origin: baseURL, localStorage: [{ name: 'hideLandingModal', value: 'true' }] }]
		}
	},
	projects: [{ name: 'desktop-chrome', use: { ...devices['Desktop Chrome'] } }]
});
