import { optionalEditorSession } from '#lib/admin/require-editor.js';
import {
	enforceProposalSubmitLimits,
	isProposalHoneypotTripped
} from '#lib/api/proposal-rate-limit.js';
import { clientIp, rateLimitResponse } from '#lib/api/rate-limit.js';
import { validateSubmitterName } from '#lib/constants/contribute/proposals.js';
import {
	emitProposalSubmitted,
	logNotificationEmitFailure
} from '#lib/utils/notifications/proposal-events.js';
import {
	ProposalValidationError,
	submitProposal
} from '#lib/services/contribution/proposal-action.js';
import type { RequestHandler } from './$types';
import { error } from '@sveltejs/kit';

type ProposalBody = {
	entityType?: string;
	entityId?: number;
	baseVersion?: number;
	patch?: Record<string, unknown>;
	submitterName?: string;
	submitterNote?: string;
	proposalId?: number;
	_hp?: string;
};

export const POST: RequestHandler = async ({ cookies, request }) => {
	const session = await optionalEditorSession(cookies);
	const ip = clientIp(request);
	const denied = enforceProposalSubmitLimits(session, ip);
	if (denied) {
		return rateLimitResponse(denied.resetAt);
	}

	let body: ProposalBody;
	try {
		body = await request.json();
	} catch {
		return error(400, 'Invalid JSON body');
	}

	if (isProposalHoneypotTripped(body as Record<string, unknown>)) {
		return Response.json({ success: true });
	}

	const submitterName =
		session?.displayName ||
		session?.username ||
		(typeof body.submitterName === 'string' ? body.submitterName : '');

	if (!session) {
		const validation = validateSubmitterName(submitterName);
		if (!validation.ok) {
			return error(400, validation.error);
		}
	}

	try {
		const proposal = await submitProposal({
			entityType: body.entityType ?? '',
			entityId: Number(body.entityId),
			baseVersion: Number(body.baseVersion),
			patch: body.patch ?? {},
			submitterName,
			submitterNote: typeof body.submitterNote === 'string' ? body.submitterNote : null,
			submitterUserId: session?.id && session.id > 0 ? session.id : null,
			proposalId: Number.isInteger(body.proposalId) ? body.proposalId : null
		});

		await emitProposalSubmitted(proposal, session?.id).catch((err) => {
			logNotificationEmitFailure('Notification emit failed', err);
		});

		return Response.json({ success: true, proposal });
	} catch (err) {
		if (err instanceof ProposalValidationError) {
			return error(400, err.message);
		}
		console.error('Failed to submit proposal:', err);
		return error(500,"Couldn't submit proposal");
	}
};