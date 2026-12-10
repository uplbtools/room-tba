import { PUBLIC_TURNSTILE_SITE_KEY } from '$app/env/public';

export function isTurnstileWidgetConfigured(): boolean {
	return Boolean(PUBLIC_TURNSTILE_SITE_KEY);
}

export function getTurnstileSiteKey(): string {
	if (!PUBLIC_TURNSTILE_SITE_KEY) {
		throw new Error('PUBLIC_TURNSTILE_SITE_KEY is not configured.');
	}
	return PUBLIC_TURNSTILE_SITE_KEY;
}
