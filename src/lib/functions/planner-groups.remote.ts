import { command, form, getRequestEvent, query } from '$app/server';
import { error } from '@sveltejs/kit';
import { optionalEditorSession } from '#lib/admin/require-editor.js';
import { sharedRateLimit } from '#lib/api/rate-limit-db.js';
import { clientIp } from '#lib/api/rate-limit.js';
import {
	CreateGroupSchema,
	GroupCodeSchema,
	JoinGroupSchema,
	MemberTokenSchema,
	PublishSchema,
	RemoveMemberSchema,
	RenameGroupSchema,
	UpdateMemberSchema
} from '#lib/schema/planner-groups.js';
import * as groups from '#lib/services/planner-groups.js';

const MINUTE = 60 * 1000;

async function caller(token: string) {
	const session = await optionalEditorSession(getRequestEvent().cookies);
	return { token, userId: session && session.id > 0 ? session.id : null };
}

async function limit(name: string, max: number, windowMs: number, key?: string) {
	const who = key ?? clientIp(getRequestEvent().request);
	const rate = await sharedRateLimit(`planner-group:${name}:${who}`, max, windowMs);
	if (!rate.allowed) error(429, 'Too many tries. Wait a few minutes and try again.');
}

async function run<T>(work: () => Promise<T>): Promise<T> {
	try {
		return await work();
	} catch (cause) {
		if (cause instanceof groups.GroupError) error(cause.status, cause.message);
		throw cause;
	}
}

/** Everything the link shows. Course and room only appear for members who chose to show classes. */
export const getGroup = query(GroupCodeSchema, (code) => run(() => groups.readGroup(code)));

/** One stamp that moves when the group or the term's classes change, so a poll can skip the full read. */
export const getGroupVersion = query(GroupCodeSchema, (code) =>
	run(() => groups.groupVersion(code))
);

/** Groups the signed-in account belongs to, for a second device. */
export const getMyGroups = query(async () => {
	const session = await optionalEditorSession(getRequestEvent().cookies);
	return session && session.id > 0 ? groups.groupsForUser(session.id) : [];
});

/** Starts a group for a term and returns its link code. */
export const createGroup = form(CreateGroupSchema, async (input) => {
	await limit('create', 10, 60 * MINUTE);
	const { name, groupName, visibility, termId, token, refs } = input;
	const code = await run(async () =>
		groups.createGroup({
			...(await caller(token)),
			name,
			groupName,
			termId,
			showClasses: visibility === 'classes',
			refs
		})
	);
	return { code };
});

/** Adds the caller to a group with their name and plan. */
export const joinGroup = form(JoinGroupSchema, async (input) => {
	await limit('join', 40, 10 * MINUTE);
	const { code, name, visibility, token, refs } = input;
	await run(async () =>
		groups.joinGroup(code, {
			...(await caller(token)),
			name,
			showClasses: visibility === 'classes',
			refs
		})
	);
	await getGroup(code).refresh();
	return { code };
});

/** Replaces the caller's sections after they change their shared plan. */
export const publishSchedule = command(PublishSchema, async ({ code, token, refs }) => {
	await limit('publish', 60, 10 * MINUTE, token.slice(0, 16));
	await run(async () => groups.publishRefs(code, await caller(token), refs));
	await getGroup(code).refresh();
});

/** Changes the caller's name or whether friends see their classes. */
export const updateMember = command(
	UpdateMemberSchema,
	async ({ code, token, name, visibility }) => {
		await limit('update', 60, 10 * MINUTE, token.slice(0, 16));
		await run(async () =>
			groups.updateMember(code, await caller(token), {
				...(name === undefined ? {} : { name }),
				...(visibility === undefined ? {} : { showClasses: visibility === 'classes' })
			})
		);
		await getGroup(code).refresh();
	}
);

/** Deletes the caller's row from the group right away. */
export const leaveGroup = command(MemberTokenSchema, async ({ code, token }) => {
	await run(async () => groups.leaveGroup(code, await caller(token)));
});

/** Which member the token belongs to, and whether they own the group. */
export const getMe = command(MemberTokenSchema, async ({ code, token }) =>
	run(async () => groups.whoAmI(code, await caller(token)))
);

/** The owner removes a member. */
export const removeMember = command(RemoveMemberSchema, async ({ code, token, memberId }) => {
	await run(async () => groups.removeMember(code, await caller(token), memberId));
	await getGroup(code).refresh();
});

/** The owner renames the group. */
export const renameGroup = command(RenameGroupSchema, async ({ code, token, name }) => {
	await run(async () => groups.renameGroup(code, await caller(token), name));
	await getGroup(code).refresh();
});

/** The owner gets a new link. The old one stops working. */
export const resetLink = command(MemberTokenSchema, async ({ code, token }) => {
	await limit('reset', 10, 60 * MINUTE, token.slice(0, 16));
	const next = await run(async () => groups.resetLink(code, await caller(token)));
	return { code: next };
});
