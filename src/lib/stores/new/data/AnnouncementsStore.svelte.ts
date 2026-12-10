import { readLocalJson, writeLocalJson } from '#lib/utils/locStorage.js';
import { seenStampFor, unreadCount, type AnnouncementWindow } from '#lib/utils/announcements.js';

const LAST_SEEN_KEY = 'announcements-last-seen';
const DISMISSED_KEY = 'announcements-dismissed';

export default class AnnouncementsStore {
	private lastSeenAt = $state(0);
	private dismissedIds = $state.raw<number[]>([]);

	hydrate() {
		this.lastSeenAt = Number(readLocalJson(LAST_SEEN_KEY, 0)) || 0;
		const ids = readLocalJson<unknown>(DISMISSED_KEY, []);
		this.dismissedIds = Array.isArray(ids) ? ids.filter((id) => typeof id === 'number') : [];
	}

	unread(items: AnnouncementWindow[]) {
		return unreadCount(items, this.lastSeenAt);
	}

	bar<T extends { id: number; severity: string }>(items: T[]) {
		const newest = (severity: string) =>
			items.find((item) => item.severity === severity && !this.dismissedIds.includes(item.id));
		return newest('critical') ?? newest('update') ?? null;
	}

	markSeen(items: AnnouncementWindow[]) {
		this.lastSeenAt = seenStampFor(items, this.lastSeenAt);
		writeLocalJson(LAST_SEEN_KEY, this.lastSeenAt);
	}

	dismiss(id: number) {
		if (this.dismissedIds.includes(id)) return;
		this.dismissedIds = [...this.dismissedIds, id];
		writeLocalJson(DISMISSED_KEY, this.dismissedIds);
	}
}
