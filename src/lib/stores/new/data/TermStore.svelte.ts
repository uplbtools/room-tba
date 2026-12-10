import { getTerms } from '#lib/functions/terms.remote.js';
import {
	resolveDefaultTermFromList,
	resolveInitialTermId,
	resolvePlannerDefaultTerm
} from '#lib/utils/term/term-calendar.js';
import { parseTermIdFromSearch, syncTermQueryParam } from '#lib/utils/term/term-url.js';
import type { TermWithCount } from '#lib/utils/types.js';
import { ACTIVE_TERM_LS_KEY } from '../../store-types';

export default class TermStore {
	terms = $state<TermWithCount[]>([]);
	pickedTermId = $state<number | null>(null);
	loaded = $state(false);
	private _init: Promise<void> | null = null;

	constructor(private isPlannerOpen: () => boolean = () => false) {}

	visitorDefaultTermId = $derived(resolveDefaultTermFromList(this.terms)?.id ?? null);

	plannerDefaultTermId = $derived(resolvePlannerDefaultTerm(this.terms)?.id ?? null);

	defaultTermId = $derived.by(() =>
		this.isPlannerOpen() ? this.plannerDefaultTermId : this.visitorDefaultTermId
	);

	get activeTermId(): number | null {
		return this.pickedTermId ?? this.defaultTermId;
	}

	set activeTermId(id: number | null) {
		this.pickedTermId = id;
	}

	activeTerm = $derived(this.terms.find((t) => t.id === this.activeTermId) ?? null);

	init = () => (this._init ??= this.load());

	private load = async () => {
		try {
			const terms = await getTerms();
			this.terms = terms;

			const fromUrl =
				typeof window !== 'undefined' ? parseTermIdFromSearch(window.location.search) : null;

			const storedRaw = localStorage.getItem(ACTIVE_TERM_LS_KEY);
			const stored = storedRaw !== null ? Number(storedRaw) : NaN;
			const storedId = Number.isFinite(stored) ? stored : null;

			const resolved = resolveInitialTermId(terms, {
				fromUrl,
				storedId
			});
			const picked =
				resolved !== null && (resolved === fromUrl || resolved === storedId) ? resolved : null;
			this.pickedTermId = picked;
			this.loaded = true;

			syncTermQueryParam(picked, this.defaultTermId);

			if (storedId !== null && storedId !== picked) {
				try {
					if (picked === null) localStorage.removeItem(ACTIVE_TERM_LS_KEY);
					else localStorage.setItem(ACTIVE_TERM_LS_KEY, String(picked));
				} catch {
					// ignore storage failures
				}
			}
		} catch (e) {
			console.error('Failed to load terms:', e);
		}
	};

	applyFromUrl = () => {
		if (typeof window === 'undefined' || !this.loaded) return;
		const fromUrl = parseTermIdFromSearch(window.location.search);
		if (fromUrl !== null && this.terms.some((term) => term.id === fromUrl)) {
			this.pickedTermId = fromUrl;
			try {
				localStorage.setItem(ACTIVE_TERM_LS_KEY, String(fromUrl));
			} catch {
				// ignore storage failures
			}
		}
	};

	setTerm = (id: number) => {
		this.pickedTermId = id;
		try {
			localStorage.setItem(ACTIVE_TERM_LS_KEY, String(id));
		} catch {
			// localStorage may be unavailable (private mode); selection still works
			// for the current session.
		}
		syncTermQueryParam(id, this.defaultTermId);
	};
}
