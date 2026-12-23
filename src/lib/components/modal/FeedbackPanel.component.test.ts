import { fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import { afterEach, describe, expect, test, vi } from 'vitest';
import FeedbackPanel from './FeedbackPanel.svelte';
import {
	feedbackQueue,
	saveFeedback,
	startFeedbackQueue
} from '#lib/stores/feedback-queue.svelte.js';
import { expectNoHorizontalOverflow, mountAtWidth } from '@test/layout-assertions';

async function typeMessage(text: string) {
	await fireEvent.change(screen.getByLabelText('Category'), { target: { value: 'Bug' } });
	const box = screen.getByLabelText('Your message');
	return fireEvent.input(box, { target: { value: text } });
}

afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
	saveFeedback('');
});

describe('FeedbackPanel', () => {
	test('renders the box, the optional contact, and both community links at 320px', () => {
		mountAtWidth(320);
		const { container } = render(FeedbackPanel);

		expect(screen.getByLabelText('Your message')).toBeVisible();
		expect(screen.getByLabelText('Contact (optional)')).toBeVisible();
		expect(screen.getByRole('link', { name: 'Messenger' })).toBeVisible();
		expect(screen.getByRole('link', { name: 'Discord' })).toBeVisible();
		expectNoHorizontalOverflow(container);
	});

	test('lists what is attached before anything is sent', () => {
		render(FeedbackPanel);
		const note = screen.getByText(/Your message includes/i);
		expect(note.textContent).toMatch(/the app version v/);
		// Template reflow may wrap the sentence; compare with collapsed whitespace.
		expect(note.textContent?.replace(/\s+/g, ' ')).toMatch(
			/No email is required, and your IP address isn't stored/i
		);
	});

	test('keeps send disabled until the message has content', async () => {
		render(FeedbackPanel);
		const send = screen.getByRole('button', { name: 'Send feedback' });
		expect(send).toBeDisabled();

		await typeMessage('   ');
		expect(send).toBeDisabled();

		await fireEvent.change(screen.getByLabelText('Category'), { target: { value: '' } });
		await fireEvent.input(screen.getByLabelText('Your message'), {
			target: { value: 'Map is blank' }
		});
		expect(send).toBeDisabled();
		await typeMessage('the map is blank');
		expect(send).toBeEnabled();
	});

	test('posts the message with its context and shows a success state', async () => {
		const fetchMock = vi.fn((..._args: [string, RequestInit?]) =>
			Promise.resolve({
				ok: true,
				json: () => Promise.resolve({ success: true })
			} as Response)
		);
		vi.stubGlobal('fetch', fetchMock);

		render(FeedbackPanel);
		await typeMessage('the map is blank');
		await fireEvent.click(screen.getByRole('button', { name: 'Send feedback' }));

		await waitFor(() => {
			expect(fetchMock).toHaveBeenCalledTimes(1);
		});
		const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
		expect(url).toBe('/api/feedback');
		const body = JSON.parse(String(init.body));
		expect(body.message).toBe('the map is blank');
		expect(body.screen).toBe('/');
		expect(body.category).toBe('Bug');
		expect(body.viewport).toMatch(/^\d+x\d+$/);
		expect(body.appVersion).toMatch(/^v/);
		expect(typeof body.wasOnline).toBe('boolean');

		await waitFor(() => {
			expect(screen.getByText(/Thanks, the team reads every message/i)).toBeVisible();
		});
	});

	test('shows a busy state and blocks a second send while in flight', async () => {
		let release: (value: Response) => void = () => {};
		const fetchMock = vi.fn(
			() =>
				new Promise<Response>((resolve) => {
					release = resolve;
				})
		);
		vi.stubGlobal('fetch', fetchMock);

		render(FeedbackPanel);
		await typeMessage('a room is missing');
		await fireEvent.click(screen.getByRole('button', { name: 'Send feedback' }));

		const busy = await screen.findByRole('button', { name: 'Sending…' });
		expect(busy).toBeDisabled();
		expect(screen.getByLabelText('Your message')).toBeDisabled();

		await fireEvent.click(busy);
		expect(fetchMock).toHaveBeenCalledTimes(1);

		release({
			ok: true,
			json: () => Promise.resolve({ success: true })
		} as Response);
		await waitFor(() => {
			expect(screen.getByText(/Thanks, the team reads every message/i)).toBeVisible();
		});
	});

	test('keeps the typed message when the send fails', async () => {
		const fetchMock = vi.fn(() =>
			Promise.resolve({
				ok: false,
				json: () => Promise.resolve({ error: 'Could not send your message.' })
			} as Response)
		);
		vi.stubGlobal('fetch', fetchMock);

		render(FeedbackPanel);
		await typeMessage('directions to CAS are wrong');
		await fireEvent.click(screen.getByRole('button', { name: 'Send feedback' }));

		await waitFor(() => {
			expect(screen.getByRole('alert')).toHaveTextContent('Could not send your message.');
		});
		expect(screen.getByLabelText('Your message')).toHaveValue('directions to CAS are wrong');
		expect(screen.getByRole('button', { name: 'Send feedback' })).toBeEnabled();
	});

	test.each([true, false])('offline report survives reopening; cancel=%s', async (cancel) => {
		const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
		const fetchMock = vi.fn(async () => new Response('{}', { status: 201 }));
		vi.stubGlobal('fetch', fetchMock);
		const first = render(FeedbackPanel);
		await typeMessage('Report sent from the bus');
		await fireEvent.click(screen.getByRole('button', { name: 'Send feedback' }));
		expect(screen.getByRole('status')).toHaveTextContent(/queued on this device/i);
		expect(fetchMock).not.toHaveBeenCalled();
		first.unmount();
		feedbackQueue.body = '';

		const stop = startFeedbackQueue();
		try {
			render(FeedbackPanel);
			if (cancel)
				await fireEvent.click(screen.getByRole('button', { name: 'Cancel queued feedback' }));
			online.mockReturnValue(true);
			window.dispatchEvent(new Event('online'));
			if (cancel) expect(fetchMock).not.toHaveBeenCalled();
			else expect(await screen.findByText(/Thanks, the team reads every message/i)).toBeVisible();
		} finally {
			stop();
		}
	});

	test('keeps the typed message when the network throws', async () => {
		vi.stubGlobal(
			'fetch',
			vi.fn(() => Promise.reject(new Error('offline')))
		);

		render(FeedbackPanel);
		await typeMessage('jeepney route missing');
		await fireEvent.click(screen.getByRole('button', { name: 'Send feedback' }));

		await waitFor(() => {
			expect(screen.getByRole('alert')).toHaveTextContent(/Network error/i);
		});
		expect(screen.getByLabelText('Your message')).toHaveValue('jeepney route missing');
	});
});
