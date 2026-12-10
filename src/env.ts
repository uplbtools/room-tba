import { defineEnvVars } from '@sveltejs/kit/env';

// @migration-task Review usage of dynamic environment variables. They fall back to the empty string if not present, which may not be what you want.
export const variables = defineEnvVars({
	KUBO_ROOM_TBA_DIRECTORY_URL: { schema: (input) => input ?? '' },
	ASTRO_E2E_SKIP_LOGIN_RATE_LIMIT: { schema: (input) => input ?? '' },
	PAYMONGO_SECRET_KEY: { schema: (input) => input ?? '' },
	CRON_SECRET: { schema: (input) => input ?? '' },
	R2_PUBLIC_URL: { schema: (input) => input ?? '' },
	ANTHROPIC_API_KEY: { schema: (input) => input ?? '' },
	DATABASE_URL: { schema: (input) => input ?? '' },
	PUBLIC_GOOGLE_MAPS_API_KEY: { public: true, schema: (input) => input ?? '' },
	ADMIN_SESSION_SECRET: {schema: (input) => input ?? ""},
	ADMIN_PASSWORD: {schema: (input) => input ?? ""},
	TURNSTILE_SECRET_KEY: { schema: (input) => input ?? '' },
	TURNSTILE_ALLOW_UNCONFIGURED: { schema: (input) => input ?? '' },
	R2_ACCOUNT_ID: { schema: (input) => input ?? '' },
	R2_ACCESS_KEY_ID: { schema: (input) => input ?? '' },
	R2_SECRET_ACCESS_KEY: { schema: (input) => input ?? '' },
	R2_BUCKET_NAME: { schema: (input) => input ?? '' },
	RESEND_API_KEY: { schema: (input) => input ?? '' },
	RESEND_FROM_EMAIL: { schema: (input) => input ?? '' },
	PUBLIC_TURNSTILE_SITE_KEY: { public: true, schema: (input) => input ?? '' },
	PUBLIC_SUPABASE_URL: { public: true, schema: (input) => input ?? '' },
	PUBLIC_SUPABASE_PUBLISHABLE_KEY: { public: true, schema: (input) => input ?? '' },
	PUBLIC_MAPTILER_KEY: { public: true, schema: (input) => input ?? '' },
	PUBLIC_APP_ENV: { public: true, schema: (input) => input ?? '' },
});
