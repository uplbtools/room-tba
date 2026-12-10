import type { SeoData } from '#lib/components/seo/seo-data.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = () => {
	const seo: SeoData = {
		title: 'Room TBA in AMIS',
		description: 'The Room TBA class planner embedded in AMIS.',
		canonicalPath: '/amis-planner',
		robots: 'noindex, nofollow'
	};
	return { seo };
};
