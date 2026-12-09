import { describe, expect, it } from 'bun:test';
import { buildingLandmarkImages } from './landmark-images';

describe('buildingLandmarkImages', () => {
	const base = {
		name: 'Not In The Manifest Hall',
		lat: 14.16,
		lon: 121.24,
		panoId: 'pano',
		googleKey: 'test-google-key'
	};

	it('leaves out street view captured before 2022', () => {
		expect(buildingLandmarkImages({ ...base, captured: '2015-06' })).toEqual([]);
		expect(buildingLandmarkImages({ ...base, captured: '2024-03' })).toHaveLength(1);
	});
});
