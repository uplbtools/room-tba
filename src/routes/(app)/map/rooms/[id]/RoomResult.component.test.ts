import { render, screen } from '@testing-library/svelte';
import { describe, expect, test, vi } from 'vitest';
import RoomResult from './RoomResult.svelte';

vi.mock('$app/navigation', () => ({ afterNavigate: vi.fn(), goto: vi.fn() }));
vi.mock('$app/state', () => ({ page: { url: new URL('http://localhost/map/rooms/1') } }));
vi.mock('#lib/functions/classes.remote.js', () => ({ getClassesByRoomId: vi.fn() }));
vi.mock('#lib/functions/final-exams.remote.js', () => ({ getFinalExams: vi.fn() }));
vi.mock('#lib/utils/context.js', () => ({
	getTermStore: () => ({ activeTermId: null }),
	getModalStore: () => ({ openModal: vi.fn() }),
	getSavedPlacesStore: () => ({ isSaved: () => false, record: vi.fn() }),
	getToast: () => ({ show: vi.fn() }),
	getUserLocation: () => ({ coords: null })
}));

const room = {
	id: 1,
	code: 'PS C-212',
	description: 'The HPC room.',
	directions: 'Wing C, 2nd floor.',
	version: 1,
	buildingId: null,
	buildingName: null,
	lat: null,
	lon: null
};

describe('RoomResult', () => {
	test('shows the description above the directions', () => {
		render(RoomResult, { room });

		const description = screen.getByText('The HPC room.');
		const directions = screen.getByText('Wing C, 2nd floor.');
		expect(
			description.compareDocumentPosition(directions) & Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy();
	});

	test('shows no description paragraph when the room has none', () => {
		render(RoomResult, { room: { ...room, description: null } });

		expect(screen.getByText('Wing C, 2nd floor.')).toBeVisible();
		expect(screen.queryByText('The HPC room.')).toBeNull();
	});
});
