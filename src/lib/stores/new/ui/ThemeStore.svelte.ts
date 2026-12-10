export type ThemePreference = 'system' | 'light' | 'dark';

export const THEME_STORAGE_KEY = 'room-tba:theme';

const DARK_QUERY = '(prefers-color-scheme: dark)';

export default class ThemeStore {
	preference: ThemePreference = $state('system');
	resolved: 'light' | 'dark' = $state('light');

	constructor() {
		if (typeof document === 'undefined') return;
		const saved = localStorage.getItem(THEME_STORAGE_KEY);
		if (saved === 'light' || saved === 'dark') this.preference = saved;
		this.apply();
		matchMedia(DARK_QUERY).addEventListener('change', () => this.apply());
	}

	public set(preference: ThemePreference) {
		this.preference = preference;
		if (preference === 'system') localStorage.removeItem(THEME_STORAGE_KEY);
		else localStorage.setItem(THEME_STORAGE_KEY, preference);
		this.apply();
	}

	private apply() {
		const systemDark = matchMedia(DARK_QUERY).matches;
		this.resolved =
			this.preference === 'system' ? (systemDark ? 'dark' : 'light') : this.preference;
		document.documentElement.dataset.theme = this.resolved;
	}
}
