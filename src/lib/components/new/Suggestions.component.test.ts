import { render, screen, waitFor } from '@testing-library/svelte';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { goto } from '$app/navigation';
import SearchInfo from '#lib/stores/SearchInfo.svelte.js';
import TermStore from '#lib/stores/new/data/TermStore.svelte.js';
import SuggestionsHost from '@test/components/SuggestionsHost.svelte';

const searchMocks = vi.hoisted(() => ({
	getClassSuggestions: vi.fn(),
	getUnionSuggestions: vi.fn()
}));

vi.mock('$app/navigation', () => ({ goto: vi.fn(async () => true) }));
vi.mock('$app/paths', () => ({ resolve: (path: string) => path }));
vi.mock('#lib/functions/search.remote.js', () => searchMocks);
vi.mock('#lib/utils/makiling-trail.js', () => ({ searchTrail: () => [] }));

const searchInfo = new SearchInfo();
const termStore = new TermStore();

vi.mock('#lib/utils/context.js', () => ({
	getSearchInfo: () => searchInfo,
	getTermStore: () => termStore,
	getMapStore: () => ({})
}));

const rows = [
	{
		id: 9,
		courseCode: 'CMSC 12',
		section: 'A',
		roomCode: 'PS 105',
		schedule: ['MWF 8-9'],
		type: 'LEC',
		roomId: 3,
		termId: 1252
	}
];

function renderSuggestions() {
	const result = render(SuggestionsHost);
	return result as typeof result & {
		component: {
			pressEnter(): void;
			pressArrow(direction: 1 | -1): void;
			clearActive(): void;
		};
	};
}

beforeEach(() => {
	vi.clearAllMocks();
	localStorage.clear();
	termStore.pickedTermId = 1252;
	searchInfo.clearSearch();
	searchInfo.updateQuery({ category: null, type: 'query', value: 'CMCS 12' });
	searchMocks.getUnionSuggestions.mockResolvedValue([]);
	searchMocks.getClassSuggestions.mockResolvedValue(rows);
});

describe('Suggestions', () => {
	test('lists the corrected course sections for a typo query', async () => {
		renderSuggestions();

		const row = await screen.findByRole('button', { name: /CMSC 12 A/ });
		expect(row).toBeVisible();
		expect(searchMocks.getClassSuggestions).toHaveBeenCalledWith({
			termId: 1252,
			course: 'CMCS 12'
		});
	});

	test('arrow keys highlight and scroll, Escape clears, and Enter opens the suggestion', async () => {
		const scrollIntoView = vi.fn();
		const original = Element.prototype.scrollIntoView;
		Element.prototype.scrollIntoView = scrollIntoView;
		try {
			const { component } = renderSuggestions();
			const row = await screen.findByRole('button', { name: /CMSC 12 A/ });

			component.pressArrow(1);
			await waitFor(() => expect(row).toHaveAttribute('data-active', 'true'));
			expect(scrollIntoView).toHaveBeenCalledWith({ block: 'nearest' });

			component.clearActive();
			expect(row).not.toHaveAttribute('data-active');

			component.pressArrow(-1);
			await waitFor(() => expect(row).toHaveAttribute('data-active', 'true'));
			component.pressEnter();
			await waitFor(() => expect(goto).toHaveBeenCalledWith('/map/rooms/3'));
		} finally {
			Element.prototype.scrollIntoView = original;
		}
	});
});
