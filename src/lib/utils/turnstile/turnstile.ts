import { dev } from '$app/env';
import { TURNSTILE_ALLOW_UNCONFIGURED, TURNSTILE_SECRET_KEY } from '$app/env/private';
import {
	turnstileMayBeUnconfigured,
	verifyTurnstileToken as verifyTurnstileTokenCore
} from './turnstile-core';

export function isTurnstileConfigured(): boolean {
	return Boolean(TURNSTILE_SECRET_KEY);
}

export async function verifyTurnstileToken(
	token: string | null | undefined,
	_remoteIp?: string
): Promise<boolean> {
	return verifyTurnstileTokenCore(token, TURNSTILE_SECRET_KEY ?? '', {
		allowUnconfigured: turnstileMayBeUnconfigured({ dev, flag: TURNSTILE_ALLOW_UNCONFIGURED })
	});
}
