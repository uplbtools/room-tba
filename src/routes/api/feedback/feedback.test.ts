import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { afterAll, beforeAll, expect, test, vi } from 'vitest';
import { feedbackTable } from '#lib/server/db/schema.js';
import type { createAccessRequest } from '#lib/services/admin/access-request.js';
import type { POST } from './+server';

const pg = new PGlite();
const db = drizzle(pg);
const notify = vi.fn(async (_event: unknown) => {});
vi.mock('$app/env/private', () => ({ ASTRO_E2E_SKIP_LOGIN_RATE_LIMIT: '1' }));
let post: typeof POST;
let requestAccess: typeof createAccessRequest;
const submission = {
	message: 'Map is blank',
	category: 'Bug',
	viewport: '390x844',
	submissionId: 'b47ee6d4-03f2-4a1e-b159-b8b140c2977d',
	screen: '/map?search=private'
};

beforeAll(async () => {
	vi.doMock('#lib/server/db/index.js', () => ({ db }));
	vi.doMock('#lib/utils/db.js', () => ({ db }));
	vi.doMock('#lib/utils/notifications/outbox', () => ({ enqueueNotification: notify }));
	await pg.exec(`CREATE TABLE feedback (id serial PRIMARY KEY, message text NOT NULL,
		contact text, screen text, app_version text, was_online boolean, created_at timestamp DEFAULT now());
		CREATE TABLE editor_access_requests (id bigserial PRIMARY KEY, user_id integer NOT NULL,
		message text NOT NULL, status text DEFAULT 'pending', decided_by integer,
		decided_at timestamp, created_at timestamp DEFAULT now())`);
	await pg.exec(
		readFileSync(
			new URL(
				'../../../lib/server/db/20261214120000_feedback_submission/migration.sql',
				import.meta.url
			),
			'utf8'
		)
	);
	// Load the route only after replacing its live database connection.
	post = (await import('./+server')).POST;
	requestAccess = (await import('#lib/services/admin/access-request.js')).createAccessRequest;
});
afterAll(() => pg.close());

const send = (body: unknown) =>
	post({
		request: new Request('http://localhost/api/feedback', {
			method: 'POST',
			body: JSON.stringify(body)
		}),
		getClientAddress: () => '127.0.0.1'
	} as Parameters<typeof post>[0]);

test('reports deduplicate retries without suppressing access requests with the same ID', async () => {
	const access = await requestAccess(
		{ id: 1, username: 'contributor', displayName: 'Contributor', role: 'contributor' },
		'I want to update building hours.'
	);
	expect((await send(submission)).status).toBe(201);
	expect((await send(submission)).status).toBe(201);
	expect(await db.select().from(feedbackTable)).toEqual([
		expect.objectContaining({ category: 'Bug', viewport: '390x844', screen: '/map' })
	]);
	expect(notify).toHaveBeenCalledTimes(2);
	expect(notify).toHaveBeenNthCalledWith(
		1,
		expect.objectContaining({
			idempotencyKey: `feedback:access-request:${access.id}:submitted`,
			payload: expect.objectContaining({ feedbackId: access.id })
		})
	);
	expect(notify).toHaveBeenNthCalledWith(
		2,
		expect.objectContaining({
			idempotencyKey: `feedback:report:${access.id}:submitted`,
			payload: expect.objectContaining({
				feedbackId: access.id,
				category: 'Bug',
				viewport: '390x844'
			})
		})
	);
});

test.each([
	{ category: undefined },
	{ category: 'typo' },
	{ viewport: '0x844' },
	{ submissionId: 'bad' }
])('rejects invalid submission fields: %j', async (patch) =>
	expect((await send({ ...submission, ...patch })).status).toBe(400)
);

test('still accepts legacy free-text reports', async () => {
	expect((await send({ message: 'Legacy feedback' })).status).toBe(201);
});
