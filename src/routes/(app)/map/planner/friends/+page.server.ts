import type { SeoData } from '#lib/components/seo/seo-data.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = () => {
	const seo: SeoData = {
		title: 'Friends schedule | Room TBA',
		description: 'See when your group is free this week.',
		canonicalPath: '/map/planner/friends',
		robots: 'noindex,nofollow'
	};
	return { seo };
};
