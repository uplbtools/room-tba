import { getRequestEvent, query } from '$app/server';
import * as v from 'valibot';
import { optionalEditorSession } from '#lib/admin/require-editor.js';
import {
	BOARD_SOURCES,
	getContributorLeaderboard,
	getContributorProfile as loadContributorProfile,
	getContributorStanding
} from '#lib/services/contribution/contributor-action.js';

const params = v.object({
	window: v.picklist(['month', 'semester', 'all']),
	board: v.picklist(['community', 'editors'])
});

/** Top contributors for a time window and board. */
export const getLeaderboard = query(params, ({ window, board }) =>
	getContributorLeaderboard(window, BOARD_SOURCES[board])
);

/** The signed-in contributor's standing on a board, or null when signed out. */
export const getMyStanding = query(params, async ({ window, board }) => {
	const session = await optionalEditorSession(getRequestEvent().cookies);
	return session && session.id > 0
		? getContributorStanding(window, BOARD_SOURCES[board], session.id)
		: null;
});

/** One contributor's profile on a board. */
export const getContributorProfile = query(
	v.object({ key: v.pipe(v.string(), v.regex(/^[ucn].{1,120}$/s)), board: params.entries.board }),
	({ key, board }) => loadContributorProfile(key, BOARD_SOURCES[board])
);
