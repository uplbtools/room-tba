import { groupClassesByOffering } from '#lib/utils/class-offering-groups.js';
import type { ClassMapValue } from '#lib/utils/types.js';
import { sectionNaturalKey, type PlannerPlan } from './types.js';

export type SharedSectionRef = {
	courseCode: string;
	section: string;
	type: string;
};

export type DecodedSharePlan = {
	termId: number;
	refs: SharedSectionRef[];
};

type SharePayload = {
	v: 1;
	t: number;
	s: [string, string, string][]; // [courseCode, section, type]
};

const toBase64Url = (text: string): string =>
	btoa(String.fromCharCode(...new TextEncoder().encode(text)))
		.replaceAll('+', '-')
		.replaceAll('/', '_')
		.replace(/=+$/, '');

const fromBase64Url = (encoded: string): string => {
	const base64 = encoded.replaceAll('-', '+').replaceAll('_', '/');
	const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
	return new TextDecoder().decode(bytes);
};

/** Encode a plan's natural keys for a `?plan=` share URL (~300 chars for 10 sections). */
export function encodeSharePlan(plan: PlannerPlan): string {
	const payload: SharePayload = {
		v: 1,
		t: plan.termId,
		s: plan.sections.map((s) => [s.courseCode, s.section, s.type])
	};
	return toBase64Url(JSON.stringify(payload));
}

/** Courses and term for GradeSim to pin to the student's plan. */
export function gradesimTakePayload(plan: PlannerPlan): { term: number; codes: string[] } | null {
	const codes = [...new Set(plan.sections.filter((s) => !s.stale).map((s) => s.courseCode))];
	if (codes.length === 0) return null;
	return { term: plan.termId, codes };
}

/** GradeSim pins these courses to the term in the student's own plan. */
export function gradesimTakeUrl(plan: PlannerPlan): string | null {
	const payload = gradesimTakePayload(plan);
	if (!payload) return null;
	return `https://gradesim.uplb.tools/?take=${payload.codes.map(encodeURIComponent).join(',')}&term=${payload.term}#planner`;
}

function parseRefs(s: unknown): SharedSectionRef[] | null {
	if (!Array.isArray(s)) return null;
	const refs: SharedSectionRef[] = [];
	for (const entry of s) {
		if (
			!Array.isArray(entry) ||
			entry.length !== 3 ||
			entry.some((part) => typeof part !== 'string')
		) {
			return null;
		}
		refs.push({ courseCode: entry[0], section: entry[1], type: entry[2] });
	}
	return refs;
}

/** Decode a `?plan=` payload. Null on any parse/shape error. */
export function decodeSharePlan(raw: string | null): DecodedSharePlan | null {
	if (!raw) return null;
	try {
		const payload: unknown = JSON.parse(fromBase64Url(raw));
		if (!payload || typeof payload !== 'object') return null;
		const { v, t, s } = payload as SharePayload;
		if (v !== 1 || typeof t !== 'number') return null;
		const refs = parseRefs(s);
		return refs && { termId: t, refs };
	} catch {
		return null;
	}
}

export type GroupMember = { name: string; refs: SharedSectionRef[] };

export type DecodedGroup = { termId: number; members: GroupMember[] };

type GroupPayload = {
	v: 1;
	t: number;
	p: [string, [string, string, string][]][]; // [name, refs]
};

/** Encode everyone's schedules for one `?group=` link. */
export function encodeGroup(
	termId: number,
	members: { name: string; sections: SharedSectionRef[] }[]
): string {
	const payload: GroupPayload = {
		v: 1,
		t: termId,
		p: members.map((m) => [m.name, m.sections.map((s) => [s.courseCode, s.section, s.type])])
	};
	return toBase64Url(JSON.stringify(payload));
}

/** Decode a `?group=` payload. Null on any parse/shape error. */
export function decodeGroup(raw: string | null): DecodedGroup | null {
	if (!raw) return null;
	try {
		const payload: unknown = JSON.parse(fromBase64Url(raw));
		if (!payload || typeof payload !== 'object') return null;
		const { v, t, p } = payload as GroupPayload;
		if (v !== 1 || typeof t !== 'number' || !Array.isArray(p)) return null;
		const members: GroupMember[] = [];
		for (const entry of p) {
			if (!Array.isArray(entry) || typeof entry[0] !== 'string' || !entry[0].trim()) return null;
			const refs = parseRefs(entry[1]);
			if (!refs) return null;
			members.push({ name: entry[0].trim().slice(0, 30), refs });
		}
		return { termId: t, members };
	} catch {
		return null;
	}
}

/**
 * Refs from another app (GradeSim reading AMIS) may leave out the type, or the section too.
 * A ref with no type takes every class in its section, and a ref with no section takes
 * the course's first offering.
 */
export function expandSharedRefs(
	refs: SharedSectionRef[],
	rows: ClassMapValue[]
): SharedSectionRef[] {
	const out = new Map<string, SharedSectionRef>();
	for (const ref of refs) {
		const course = rows.filter((row) => row.courseCode === ref.courseCode);
		const matches = ref.type
			? [ref]
			: (ref.section
					? course.filter((row) => row.section === ref.section)
					: (groupClassesByOffering(course)[0]?.sections ?? [])
				).map((row) => ({
					courseCode: ref.courseCode,
					section: row.section ?? '',
					type: row.type ?? ''
				}));
		for (const match of matches.length > 0 ? matches : [ref]) {
			out.set(sectionNaturalKey(match), match);
		}
	}
	return [...out.values()];
}
