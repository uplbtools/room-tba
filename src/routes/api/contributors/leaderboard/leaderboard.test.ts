import { describe, expect, test, vi } from 'vitest';

const getContributorLeaderboard = vi.hoisted(() =>
	vi.fn(async () => ({ period: null, rows: [{ rank: 1, displayName: 'Ana' }], hallOfFame: [] }))
);

vi.mock('#lib/services/contribution/contributor-action.js', () => ({
	BOARD_SOURCES: { community: 'proposal_approved', editors: 'editor_published' },
	getContributorLeaderboard
}));

const { GET } = await import('./+server');

const call = (query: string) =>
	GET({
		url: new URL(`https://room.test/api/contributors/leaderboard${query}`),
		setHeaders: vi.fn()
	} as never);

describe('GET /api/contributors/leaderboard', () => {
	test('returns rows and the entries the Discord bot reads', async () => {
		const body = await (await call('?window=semester&board=editors')).json();
		expect(getContributorLeaderboard).toHaveBeenCalledWith('semester', 'editor_published');
		expect(body).toMatchObject({ window: 'semester', board: 'editors', entries: body.rows });
	});

	test('falls back to the month on the community board', async () => {
		await call('?window=nope&board=x');
		expect(getContributorLeaderboard).toHaveBeenLastCalledWith('month', 'proposal_approved');
	});
});
