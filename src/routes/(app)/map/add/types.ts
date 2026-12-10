export const ADD_TYPES = ['place', 'building', 'dorm', 'organization'] as const;

export type AddType = (typeof ADD_TYPES)[number];

export const ADD_LABELS: Record<AddType, string> = {
	place: 'Place',
	building: 'Building',
	dorm: 'Dorm',
	organization: 'Organization'
};
