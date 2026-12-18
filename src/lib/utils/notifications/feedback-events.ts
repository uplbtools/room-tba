import { enqueueNotification } from './outbox';
import type { FeedbackSubmittedPayload } from './types';

/**
 * Both sources use the same wire event, but their numeric IDs come from different tables.
 *
 * The `feedback` row is the system of record; this is best-effort. Callers must
 * persist first and swallow failures via `logNotificationEmitFailure` — the
 * gateway has returned 500 in practice and a submitter must never see that.
 */
export async function emitFeedbackSubmitted(
	kind: 'report' | 'access-request',
	payload: FeedbackSubmittedPayload
): Promise<void> {
	await enqueueNotification({
		schemaVersion: 1,
		type: 'feedback.submitted',
		source: 'room-tba',
		occurredAt: new Date().toISOString(),
		idempotencyKey: `feedback:${kind}:${payload.feedbackId}:submitted`,
		payload
	});
}
