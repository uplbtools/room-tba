import * as v from 'valibot';
import { json } from '#lib/api/json.js';
import {
	BOARD_SOURCES,
	getContributorLeaderboard
} from '#lib/services/contribution/contributor-action.js';
import { LEADERBOARD_WINDOWS } from '#lib/utils/contributors/scoring.js';
import type { RequestHandler } from './$types';

const Query = v.object({
	window: v.fallback(v.picklist(LEADERBOARD_WINDOWS), 'month'),
	board: v.fallback(v.picklist(['community', 'editors']), 'community')
});

/** Public leaderboard for outside callers such as the Discord bot. `entries` repeats `rows` for the bot. */
export const GET: RequestHandler = async ({ url, setHeaders }) => {
	const { window, board } = v.parse(Query, Object.fromEntries(url.searchParams));
	try {
		const result = await getContributorLeaderboard(window, BOARD_SOURCES[board]);
		setHeaders({ 'Cache-Control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=300' });
		return json({ window, board, ...result, entries: result.rows });
	} catch (error) {
		console.error('leaderboard query failed:', error);
		return json({ error: 'Leaderboard is temporarily unavailable.' }, 500);
	}
};
