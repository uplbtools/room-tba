const key = 'room-tba:queued-feedback';
export const feedbackQueue = $state({ body: '', sending: false, failed: false, delivered: false });

export function saveFeedback(body: string) {
	if (body && localStorage.getItem(key)) throw new Error('Feedback already queued.');
	if (body) localStorage.setItem(key, body);
	else localStorage.removeItem(key);
	feedbackQueue.body = body;
	feedbackQueue.failed = feedbackQueue.delivered = false;
}

export function postFeedback(body: string) {
	return fetch('/api/feedback', {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		signal: AbortSignal.timeout(15_000),
		body
	});
}

export async function retryFeedback() {
	if (!navigator.onLine || feedbackQueue.sending) return;
	feedbackQueue.sending = true;
	try {
		const body = localStorage.getItem(key);
		if (body && (await postFeedback(body)).ok && localStorage.getItem(key) === body) {
			saveFeedback('');
			feedbackQueue.delivered = true;
		} else if (body) feedbackQueue.failed = true;
	} catch {
		feedbackQueue.failed = true;
	} finally {
		feedbackQueue.sending = false;
	}
}

export function startFeedbackQueue() {
	const sync = () => {
		try {
			feedbackQueue.body = localStorage.getItem(key) ?? '';
		} catch {
			// Submitting reports a storage error if the user tries to queue one.
		}
	};
	sync();
	void retryFeedback();
	window.addEventListener('online', retryFeedback);
	window.addEventListener('storage', sync);
	return () => {
		window.removeEventListener('online', retryFeedback);
		window.removeEventListener('storage', sync);
	};
}
