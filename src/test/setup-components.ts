import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/svelte';
import { afterEach, vi } from 'vitest';
import '#lib/components/map-chrome/map-chrome.css';

vi.mock('$app/env/public', () => ({
	PUBLIC_GOOGLE_MAPS_API_KEY: undefined,
	PUBLIC_TURNSTILE_SITE_KEY: undefined,
	PUBLIC_SUPABASE_URL: undefined,
	PUBLIC_SUPABASE_PUBLISHABLE_KEY: undefined,
	PUBLIC_MAPTILER_KEY: undefined,
	PUBLIC_APP_ENV: undefined
}));

document.documentElement.style.setProperty('--map-chrome-toggle-size', '2.75rem');

Element.prototype.animate = () =>
	({
		finished: Promise.resolve(),
		cancel: () => {}
	}) as unknown as Animation;

afterEach(() => {
	cleanup();
});
