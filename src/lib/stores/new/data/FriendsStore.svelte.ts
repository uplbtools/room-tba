import { publishSchedule } from '#lib/functions/planner-groups.remote.js';
import { readLocalJson, writeLocalJson } from '#lib/utils/locStorage.js';
import type { PlannerPlan } from '#lib/utils/planner/types.js';
import { FRIEND_GROUPS_LS_KEY } from '../../store-types';

export type Membership = {
	code: string;
	groupName: string;
	token: string;
	termId: number;
	name: string;
	planId: string;
	showClasses: boolean;
};

const DEBOUNCE_MS = 2000;

/** The groups this browser joined, with the token that proves it, and the schedule it shares. */
export default class FriendsStore {
	memberships = $state<Membership[]>([]);
	/** Codes whose last publish failed and will retry when the browser is online again. */
	failed = $state<string[]>([]);
	private sent = new Map<string, string>();
	private timer: ReturnType<typeof setTimeout> | null = null;

	constructor(private getPlans: () => PlannerPlan[]) {}

	init = () => {
		this.memberships = readLocalJson<Membership[]>(FRIEND_GROUPS_LS_KEY, []);
	};

	get = (code: string) => this.memberships.find((m) => m.code === code);

	add = (membership: Membership) => {
		this.memberships = [...this.memberships.filter((m) => m.code !== membership.code), membership];
		this.save();
	};

	remove = (code: string) => {
		this.memberships = this.memberships.filter((m) => m.code !== code);
		this.sent.delete(code);
		this.save();
	};

	/** Which plan a membership shares, falling back to the term's first plan. */
	planFor = (m: Membership) => {
		const plans = this.getPlans();
		return plans.find((p) => p.id === m.planId) ?? plans.find((p) => p.termId === m.termId);
	};

	refsFor = (m: Membership): [string, string, string][] =>
		(this.planFor(m)?.sections ?? []).map((s) => [s.courseCode, s.section, s.type]);

	/** Remember what the server already has, so an unchanged plan isn't sent again. */
	markSent = (m: Membership) => this.sent.set(m.code, JSON.stringify(this.refsFor(m)));

	/** Send changed plans to their groups once edits pause. */
	publishSoon = () => {
		if (this.timer) clearTimeout(this.timer);
		this.timer = setTimeout(this.publishAll, DEBOUNCE_MS);
	};

	publishAll = async () => {
		for (const m of this.memberships) {
			if (!this.planFor(m)) continue;
			const refs = this.refsFor(m);
			const key = JSON.stringify(refs);
			if (this.sent.get(m.code) === key) continue;
			try {
				await publishSchedule({ code: m.code, token: m.token, refs });
				this.sent.set(m.code, key);
				this.failed = this.failed.filter((c) => c !== m.code);
			} catch {
				if (!this.failed.includes(m.code)) this.failed.push(m.code);
			}
		}
	};

	/** A fresh secret for a new membership. */
	newToken = () => crypto.randomUUID().replaceAll('-', '');

	private save() {
		writeLocalJson(FRIEND_GROUPS_LS_KEY, this.memberships);
	}
}
