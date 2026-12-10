import { render } from '@testing-library/svelte';
import { describe, expect, test, vi } from 'vitest';
import PlannerFriends from './PlannerFriends.svelte';
import PlannerStore from '#lib/stores/new/data/PlannerStore.svelte.js';
import ToastStore from '#lib/stores/new/ui/ToastStore.svelte.js';

vi.mock('#lib/utils/context.js', () => ({
	getPlannerStore: () => plannerStore,
	getToast: () => toastStore
}));

const plannerStore = new PlannerStore(() => 1252);
const toastStore = new ToastStore();

describe('PlannerFriends', () => {
	test('stays open when the friend list is replaced but still empty', async () => {
		const { container } = render(PlannerFriends);
		const details = container.querySelector('details')!;
		details.open = true;
		plannerStore.friends = [{ name: 'Other term', termId: 1, sections: [] }];
		await vi.waitFor(() => expect(plannerStore.friendsForTerm).toHaveLength(0));
		await Promise.resolve();
		expect(details.open).toBe(true);
	});
});
