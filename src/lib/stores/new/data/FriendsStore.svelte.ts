import { readLocalJson, writeLocalJson } from '#lib/utils/locStorage.js';
import { FRIEND_GROUPS_LS_KEY } from '../../store-types';

export type Membership = {
	code: string;
	token: string;
	termId: number;
	name: string;
	planId: string;
	showClasses: boolean;
};

/** The groups this browser joined, with the token that proves it. */
export default class FriendsStore {
	memberships = $state<Membership[]>([]);

	init = () => {
		this.memberships = readLocalJson<Membership[]>(FRIEND_GROUPS_LS_KEY, []);
	};

	get = (code: string) => this.memberships.find((m) => m.code === code);

	add = (membership: Membership) => {
		this.memberships = [...this.memberships.filter((m) => m.code !== membership.code), membership];
		writeLocalJson(FRIEND_GROUPS_LS_KEY, this.memberships);
	};

	remove = (code: string) => {
		this.memberships = this.memberships.filter((m) => m.code !== code);
		writeLocalJson(FRIEND_GROUPS_LS_KEY, this.memberships);
	};

	/** A fresh secret for a new membership. */
	newToken = () => crypto.randomUUID().replaceAll('-', '');
}
