<script lang="ts">
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import GraduationCap from '@lucide/svelte/icons/graduation-cap';
	import Share2 from '@lucide/svelte/icons/share-2';
	import ImageDown from '@lucide/svelte/icons/image-down';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Copy from '@lucide/svelte/icons/copy';
	import Plus from '@lucide/svelte/icons/plus';
	import Send from '@lucide/svelte/icons/send';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import Users from '@lucide/svelte/icons/users';
	import { fly } from 'svelte/transition';
	import { trapFocus } from '#lib/utils/focus-trap.js';
	import { fullScreenDismiss, fullScreenReveal } from '#lib/utils/motion.js';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { getFinalExams } from '#lib/functions/final-exams.remote.js';
	import {
		getFriendsStore,
		getPlannerStore,
		getSearchInfo,
		getTermStore,
		getToast
	} from '#lib/utils/context.js';
	import {
		COURSE_CHANGE_DISCLAIMER,
		isNoRoomNeededClassType,
		ROOM_SCHEDULE_SCOPE_NOTE
	} from '#lib/amis/room-scheduled-types.js';
	import { changeOfMatriculationLabel } from '#lib/utils/term/term-calendar.js';
	import { withTermQuery } from '#lib/utils/term/term-url.js';
	import { FINALS_SCOPE_NOTE } from '#lib/utils/final-exams/final-exams.js';
	import { isUnscheduled } from '#lib/utils/planner/conflicts.js';
	import {
		formatMinutesRange,
		formatScheduleShort,
		formatSectionType
	} from '#lib/utils/planner/format.js';
	import { buildPlanIcs } from '#lib/utils/planner/ics.js';
	import {
		AMIS_AUTH_TIMEOUT_MS,
		AMIS_LOGIN_REQUIRED_MESSAGE,
		AMIS_ORIGIN,
		buildApplyPayload,
		hasGradeSimBridge,
		requestAmisApply,
		requestAmisAuthStatus,
		validateApplySections,
		type ApplyFlowState
	} from '#lib/utils/planner/apply-to-amis.js';
	import { renderPlanToPng } from '#lib/utils/planner/plan-image.js';
	import {
		encodeSharePlan,
		gradesimTakePayload,
		gradesimTakeUrl
	} from '#lib/utils/planner/share-codec.js';
	import FinalExamsList from '#lib/components/room/FinalExamsList.svelte';
	import TermSelector from '#lib/components/TermSelector.svelte';
	import GoogleCalendarIcon from '#lib/components/icons/GoogleCalendarIcon.svelte';
	import AmisInstructor from './AmisInstructor.svelte';
	import PlannerCourseSearch from './PlannerCourseSearch.svelte';
	import PlannerFindSchedule from './PlannerFindSchedule.svelte';
	import PlannerGrid from './PlannerGrid.svelte';
	import type { ClassOfferingGroup } from '#lib/utils/class-offering-groups.js';
	import type { ClassMapValue, FinalExamRow } from '#lib/utils/types.js';
	import { onDestroy, onMount, tick } from 'svelte';
	import { MediaQuery } from 'svelte/reactivity';

	const {
		embedded = false,
		externalProgram = '',
		onOpenGradeSim
	}: {
		embedded?: boolean;
		externalProgram?: string;
		onOpenGradeSim?: (payload: { term: number; codes: string[] }) => void;
	} = $props();

	const reducedMotion = new MediaQuery('(prefers-reduced-motion: reduce)');

	const plannerStore = getPlannerStore();
	const friendsStore = getFriendsStore();
	const termGroups = $derived(
		friendsStore.memberships.filter((m) => m.termId === plannerStore.activeTermId)
	);
	const friendsHref = $derived(
		termGroups.length === 1
			? resolve(`map/planner/friends/${termGroups[0].code}`)
			: resolve('map/planner/friends')
	);
	const sharedPlanIds = $derived(
		new Set(termGroups.map((m) => friendsStore.planFor(m)?.id).filter(Boolean))
	);
	const termStore = getTermStore();
	const toastStore = getToast();
	const searchInfo = getSearchInfo();

	let screenEl = $state<HTMLDivElement | null>(null);

	const plan = $derived(plannerStore.activePlan);
	const termId = $derived(plan?.termId ?? null);
	// A string, so a plan write that keeps the same courses does not reload them.
	const courseKey = $derived(
		[...new Set((plan?.sections ?? []).map((s) => s.courseCode))].sort().join('\n')
	);
	const courseClasses = $derived(loadCourseClasses(termId, courseKey, authRefreshNonce));
	const finals = $derived(loadFinals(termId, courseKey, authRefreshNonce));

	async function loadCourseClasses(termId: number | null, courseKey: string, _refreshNonce: number) {
		const codes = courseKey ? courseKey.split('\n') : [];
		const results = await Promise.all(
			codes.map((code) =>
				termId == null
					? { code, rows: [] as ClassMapValue[], ok: false }
					: plannerStore.classesByCourseCode(termId, code).then(
							(rows) => ({ code, rows, ok: true }),
							() => ({ code, rows: [] as ClassMapValue[], ok: false })
						)
			)
		);
		const ok = results.filter((r) => r.ok);
		return {
			rows: ok.flatMap((r) => r.rows),
			fetchedCourses: new Set(ok.map((r) => r.code)),
			resolvedCourses: results.map((r) => r.code)
		};
	}

	async function loadFinals(termId: number | null, courseKey: string, _refreshNonce: number): Promise<FinalExamRow[]> {
		if (termId == null || !courseKey) return [];
		const results = await Promise.all(
			courseKey
				.split('\n')
				.map((courseCode) => getFinalExams({ termId, courseCode }).catch(() => []))
		);
		return results.flat();
	}

	// Write fresh rooms and times into the saved plan once per open.
	onMount(async () => {
		const { rows, fetchedCourses } = await courseClasses;
		if (fetchedCourses.size > 0) plannerStore.refreshActivePlan(rows, fetchedCourses);
	});
	const offerings = $derived.by(() => {
		const seen = new Map<string, { courseCode: string; section: string; titles: string[] }>();
		for (const s of plan?.sections ?? []) {
			const key = `${s.courseCode}::${s.section}`;
			if (!seen.has(key)) {
				seen.set(key, {
					courseCode: s.courseCode,
					section: s.section,
					titles: []
				});
			}
			if (s.courseTitle) seen.get(key)?.titles.push(s.courseTitle);
		}
		return [...seen.values()];
	});
	// Group a course's components (LEC + its lab/recit) so the list visually
	// links them as one enrollment unit. Excludes stale rows (shown separately).
	const courseGroups = $derived.by(() => {
		const byCourse = new Map<
			string,
			{
				key: string;
				courseCode: string;
				title: string | null;
				sections: NonNullable<typeof plan>['sections'];
			}
		>();
		for (const s of plan?.sections ?? []) {
			if (s.stale) continue;
			const titleKey = (s.courseTitle ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
			const key = `${s.courseCode}::${titleKey}`;
			let g = byCourse.get(key);
			if (!g) {
				g = {
					key,
					courseCode: s.courseCode,
					title: s.courseTitle ?? null,
					sections: []
				};
				byCourse.set(key, g);
			}
			if (!g.title && s.courseTitle) g.title = s.courseTitle;
			g.sections.push(s);
		}
		for (const g of byCourse.values()) {
			g.sections.sort((a, b) => (a.type === 'LEC' ? 0 : 1) - (b.type === 'LEC' ? 0 : 1));
		}
		return [...byCourse.values()];
	});

	const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
	const conflictPairs = $derived.by(() => {
		const byPair = new Map<string, { label: string; days: string[]; range: string }>();
		for (const { a, b } of plannerStore.conflicts) {
			const key = `${a.courseCode} ${a.section}|${b.courseCode} ${b.section}`;
			let pair = byPair.get(key);
			if (!pair) {
				pair = {
					label: `${a.courseCode} ${a.section} overlaps ${b.courseCode} ${b.section}`,
					days: [],
					range: formatMinutesRange(Math.max(a.startMin, b.startMin), Math.min(a.endMin, b.endMin))
				};
				byPair.set(key, pair);
			}
			const day = DAY_NAMES[a.dayIndex] ?? '';
			if (!pair.days.includes(day)) pair.days.push(day);
		}
		return [...byPair.values()];
	});

	const unscheduled = $derived(
		(plan?.sections ?? []).filter(
			(s) => !s.stale && isUnscheduled(s) && !isNoRoomNeededClassType(s.type)
		)
	);
	const noRoomNeeded = $derived(
		(plan?.sections ?? []).filter(
			(s) => !s.stale && isUnscheduled(s) && isNoRoomNeededClassType(s.type)
		)
	);
	const staleSections = $derived((plan?.sections ?? []).filter((s) => s.stale));
	function planFinals(finals: FinalExamRow[]) {
		const sectionsByCourse = new Map<string, Set<string>>();
		for (const s of plan?.sections ?? []) {
			if (!sectionsByCourse.has(s.courseCode)) {
				sectionsByCourse.set(s.courseCode, new Set());
			}
			sectionsByCourse.get(s.courseCode)?.add(s.section);
		}
		return finals.filter(
			(exam) =>
				sectionsByCourse.has(exam.courseCode) &&
				(!exam.section || sectionsByCourse.get(exam.courseCode)?.has(exam.section))
		);
	}

	function swapSection(courseCode: string, toSections: ClassMapValue[], fromSection?: string) {
		if (fromSection) {
			const swapped = plannerStore.swapCourseSection(courseCode, fromSection, toSections);
			if (!swapped) toastStore.show('You can add at most 2 HK subjects per plan.', 'info');
			return;
		}
		plannerStore.replaceCourse(courseCode, toSections);
	}

	function useSchedule(groups: ClassOfferingGroup[]) {
		for (const group of groups) swapSection(group.courseCode, group.sections);
		toastStore.show('Schedule applied', 'success');
	}

	function close() {
		if (!embedded) {
			goto(resolve('map'));
		} else if (window.parent !== window) {
			window.parent.postMessage({ type: 'ROOM_TBA_PLANNER_CLOSE' }, 'https://amis.uplb.edu.ph');
		} else {
			goto(resolve('map/planner'));
		}
	}

	function undoPlannerChange() {
		if (plannerStore.undo()) {
			toastStore.show('Undid the last change', 'info');
		}
	}

	function redoPlannerChange() {
		if (plannerStore.redo()) {
			toastStore.show('Redid the last change', 'info');
		}
	}

	function isTypingTarget(target: EventTarget | null): boolean {
		if (!(target instanceof HTMLElement)) return false;
		const tag = target.tagName.toUpperCase();
		if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
		if (target.isContentEditable) return true;
		return Boolean(
			target.closest('input,textarea,select,[contenteditable=""],[contenteditable="true"]')
		);
	}

	function onHistoryKeydown(event: KeyboardEvent) {
		if (event.defaultPrevented || event.altKey) return;
		if (!(event.ctrlKey || event.metaKey)) return;
		if (isTypingTarget(event.target)) return;
		const key = event.key.toLowerCase();
		if (key === 'z' && !event.shiftKey) {
			if (!plannerStore.canUndo || !plannerStore.undo()) return;
			event.preventDefault();
			toastStore.show('Undid the last change', 'info');
		} else if (key === 'y' || (key === 'z' && event.shiftKey)) {
			if (!plannerStore.canRedo || !plannerStore.redo()) return;
			event.preventDefault();
			toastStore.show('Redid the last change', 'info');
		}
	}

	async function openRoom(roomCode: string) {
		if (!roomCode) return;
		if (embedded) {
			const { rows } = await courseClasses;
			const roomId = rows.find((row) => row.roomCode === roomCode && row.roomId)?.roomId;
			if (roomId) {
				window.open(
					withTermQuery(`/map/rooms/${roomId}`, termStore.activeTermId),
					'_blank',
					'noopener,noreferrer'
				);
			}
			return;
		}
		searchInfo.updateQuery({
			type: 'result',
			category: 'room',
			value: roomCode
		});
		close();
	}

	async function copyShareLink() {
		if (!plan || !hasSchedule) return;
		const url = `${location.origin}/map/planner?plan=${encodeSharePlan(plan)}`;
		try {
			await navigator.clipboard.writeText(url);
			toastStore.show('Share link copied', 'success');
		} catch {
			toastStore.show("Couldn't copy the link", 'error');
		}
	}

	async function downloadIcs() {
		if (!plan || !hasSchedule) return;
		const term = termStore.activeTerm;
		const [{ rows }, exams] = await Promise.all([courseClasses, finals]);
		const ics = buildPlanIcs(plan, term ? { startsOn: term.startsOn, endsOn: term.endsOn } : null, {
			finals: planFinals(exams),
			roomIds: Object.fromEntries(
				[...rows, ...exams].flatMap((row) =>
					row.roomCode && row.roomId ? [[row.roomCode, row.roomId]] : []
				)
			)
		});
		const blob = new Blob([ics], { type: 'text/calendar' });
		const url = URL.createObjectURL(blob);
		const link = document.createElement('a');
		link.href = url;
		link.download = `${planFileSlug(plan.label)}-${plan.termId}.ics`;
		link.click();
		URL.revokeObjectURL(url);
	}

	let exportingImage = $state(false);

	async function saveAsImage() {
		if (!plan || !hasSchedule || exportingImage) return;
		exportingImage = true;
		try {
			const blob = await renderPlanToPng(plan, {
				termLabel: termStore.activeTerm?.label ?? null
			});
			const url = URL.createObjectURL(blob);
			const link = document.createElement('a');
			link.href = url;
			link.download = `${planFileSlug(plan.label)}-${plan.termId}.png`;
			link.click();
			URL.revokeObjectURL(url);
		} catch {
			toastStore.show("Couldn't create the image", 'error');
		} finally {
			exportingImage = false;
		}
	}

	function planFileSlug(label: string): string {
		return (
			label
				.toLowerCase()
				.replace(/[^a-z0-9]+/g, '-')
				.replace(/^-+|-+$/g, '') || 'plan'
		);
	}

	const gradesimUrl = $derived(plan ? gradesimTakeUrl(plan) : null);

	// Share / calendar / image only make sense once something is scheduled; the
	// buttons stay visible but disabled before then so the affordance is known.
	const hasSchedule = $derived((plan?.sections ?? []).some((s) => !s.stale && !isUnscheduled(s)));
	const applyableSections = $derived((plan?.sections ?? []).filter((s) => !s.stale));

	// Native Room TBA renders the Apply button beside Undo/Redo. GradeSim's
	// AMIS auth marker mirrored onto <html> for refresh/error handling; the
	// Apply button stays enabled and redirects to AMIS on success.
	type AmisAuthMarker =
		| "authenticated"
		| "not_logged_in"
		| "wrong_route"
		| "session_expired"
		| "bridge_unavailable"
		| "unknown";
	let amisAuthMarker = $state<AmisAuthMarker>("unknown");
	let bridgeConnected = $state(false);
	let authRefreshNonce = $state(0);
	let authMarkerSynced = false;
	let appliedLoginRefresh = false;
	const authMarkerStartedAt = Date.now();

	function readAmisAuthMarker(): AmisAuthMarker {
		try {
			const value =
				document.documentElement.getAttribute("data-gradesim-auth-status") ||
				document.documentElement.getAttribute("data-gradesim-auth");
			return value === "authenticated" ||
				value === "not_logged_in" ||
				value === "wrong_route" ||
				value === "session_expired" ||
				value === "bridge_unavailable"
				? value
				: "unknown";
		} catch {
			return "unknown";
		}
	}

	function readBridgeConnected(): boolean {
		try {
			return document.documentElement.getAttribute("data-gradesim-connected") === "true";
		} catch {
			return false;
		}
	}

	function syncAmisAuthMarker() {
		const firstSync = !authMarkerSynced;
		const previousMarker = amisAuthMarker;
		const wasSession = previousMarker === "authenticated" || previousMarker === "wrong_route";
		const nextBridge = readBridgeConnected();
		const nextAuth = readAmisAuthMarker();
		const nextSession = nextAuth === "authenticated" || nextAuth === "wrong_route";
		authMarkerSynced = true;
		bridgeConnected = nextBridge;
		amisAuthMarker = nextAuth;
		if (!nextSession) {
			appliedLoginRefresh = false;
			if (nextBridge && applyFlowState === "checking_auth") {
				try {
					applyAttemptSeq += 1;
					abortApplyRequest();
					applyDialog = null;
					applyInFlight = false;
					transitionApply("idle", { reason: "auth_lost" });
				} catch {
					// Never leave the checking_auth lock stuck.
				}
			}
			return;
		}
		if (!firstSync && nextSession && nextAuth !== previousMarker) {
			try {
				console.info("[GradeSim Auth]", {
					status: nextAuth,
					elapsedMs: Date.now() - authMarkerStartedAt,
					source: "room-tba-marker",
				});
			} catch {
				// Structured logging is optional.
			}
		}
		if (!firstSync && !wasSession && !appliedLoginRefresh) {
			appliedLoginRefresh = true;
			clearAuthErrorsForLogin();
			// One fresh section/finals fetch as soon as AMIS login succeeds.
			authRefreshNonce += 1;
		}
	}

	// Apply to AMIS is always available (auth validation happens when the
	// background redirects to AMIS). Keep the marker watcher for refresh/errors.
	const applyLoginBlocked = $derived(false);

	// --- Apply to AMIS -------------------------------------------------------
  type ApplyDialog = {
    kind:
      | "confirm"
      | "warning"
      | "checking"
      | "login"
      | "error"
      | "success";
    title: string;
    message: string;
    errorSummary?: string;
    diagnostics?: string;
  };

  type ApplyLogEntry = {
    timestamp: string;
    runId: string;
    step: string;
    courseCode: string;
    section: string;
    selectorCount: number;
    elapsedMs: number;
    reason: string;
    [key: string]: unknown;
  };

  let applyDialog = $state<ApplyDialog | null>(null);
  let applyNoticeMessage = $state("");
  let applyFlowState = $state<ApplyFlowState>("idle");
  let applyCancelButton = $state<HTMLButtonElement | null>(null);
  let applyInFlight = $state(false);
  let applyAbort: AbortController | null = null;
  let applyAttemptSeq = 0;
  let applyRunId = "";
  let applyStartedAt = 0;
  let applyLogs: ApplyLogEntry[] = [];
  let diagnosticsCopied = $state(false);
  let diagnosticsCopiedTimer: ReturnType<typeof setTimeout> | null = null;

  function redactApplyText(value: unknown): string {
    return String(value ?? "")
      .replace(/\bBearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [redacted]")
      .replace(
        /\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g,
        "[redacted-jwt]",
      )
      .replace(/([?&](?:token|access_token|session|code)=)[^&\s]+/gi, "$1[redacted]")
      .slice(0, 500);
  }

  function safeApplyDetails(
    details: Record<string, unknown> = {},
  ): Record<string, unknown> {
    const safe: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(details)) {
      if (
        /token|authorization|cookie|session|password|email|faculty|instructor|student|user/i.test(
          key,
        )
      ) {
        continue;
      }
      if (value === undefined || typeof value === "function") continue;
      if (typeof value === "string") safe[key] = redactApplyText(value);
      else if (typeof value === "number" || typeof value === "boolean" || value === null) {
        safe[key] = value;
      } else if (Array.isArray(value)) {
        safe[key] = value.slice(0, 20).map((item) =>
          typeof item === "string" ? redactApplyText(item) : item,
        );
      } else if (typeof value === "object") {
        safe[key] = safeApplyDetails(value as Record<string, unknown>);
      }
    }
    return safe;
  }

  function recordApplyLog(
    step: string,
    details: Record<string, unknown> = {},
    level: "info" | "error" = "info",
  ) {
    const runId = String(details.runId ?? applyRunId ?? "none");
    const entry: ApplyLogEntry = {
      timestamp: new Date().toISOString(),
      runId,
      step: String(step || "unknown"),
      courseCode: String(details.courseCode ?? ""),
      section: String(details.section ?? ""),
      selectorCount: Math.max(0, Math.round(Number(details.selectorCount) || 0)),
      elapsedMs: Math.max(0, Math.round(Number(details.elapsedMs) || 0)),
      reason: String(details.reason ?? "unspecified"),
      ...safeApplyDetails(details),
    };
    applyLogs.push(entry);
    if (applyLogs.length > 100) applyLogs = applyLogs.slice(-100);
    try {
      if (level === "error") console.error("[RoomTBA Apply]", entry);
      else console.info("[RoomTBA Apply]", entry);
    } catch {
      // Logging is optional.
    }
    return entry;
  }

  function logApply(event: string, details: Record<string, unknown> = {}) {
    return recordApplyLog(event, details);
  }

  function logApplyError(stage: string, error: unknown, details: Record<string, unknown> = {}) {
    return recordApplyLog(
      stage,
      {
        reason: "error",
        error: error instanceof Error ? error.message : String(error ?? ""),
        ...details,
      },
      "error",
    );
  }

  function transitionApply(next: ApplyFlowState, details: Record<string, unknown> = {}) {
    const from = applyFlowState;
    const elapsedMs = applyStartedAt ? Date.now() - applyStartedAt : 0;
    applyFlowState = next;
    logApply("transition", { from, to: next, elapsedMs, ...details });
  }

  function buildApplyDiagnostics(result?: Record<string, unknown>): string {
    return JSON.stringify(
      {
        at: new Date().toISOString(),
        runId: applyRunId || "none",
        flowState: applyFlowState,
        dialog: applyDialog
          ? {
              kind: applyDialog.kind,
              title: applyDialog.title,
              message: redactApplyText(applyDialog.message),
              errorSummary: applyDialog.errorSummary
                ? redactApplyText(applyDialog.errorSummary)
                : undefined,
            }
          : null,
        result: result ? safeApplyDetails(result) : undefined,
        logs: applyLogs.map((entry) => safeApplyDetails(entry)),
      },
      null,
      2,
    );
  }

  async function copyApplyDiagnostics() {
    const text = applyDialog?.diagnostics || buildApplyDiagnostics();
    try {
      const clipboard = globalThis.navigator?.clipboard;
      if (clipboard?.writeText) await clipboard.writeText(text);
      diagnosticsCopied = true;
      if (diagnosticsCopiedTimer) clearTimeout(diagnosticsCopiedTimer);
      diagnosticsCopiedTimer = setTimeout(() => {
        diagnosticsCopied = false;
        diagnosticsCopiedTimer = null;
      }, 2000);
      logApply("diagnostics", { step: "copy", reason: "copied", bytes: text.length });
    } catch {
      logApply("diagnostics", { step: "copy", reason: "copy_failed", bytes: text.length });
    }
  }

  function abortApplyRequest() {
    try {
      applyAbort?.abort();
    } catch {
      // Abort is best effort.
    }
    applyAbort = null;
  }

  function clearApplyUi() {
    applyInFlight = false;
    applyAbort = null;
  }

  const MISSING_BRIDGE_MESSAGE =
    "GradeSim extension not connected. Install or enable the GradeSim extension, reload this Room TBA tab, then click Apply to AMIS again. Your planner schedule is unchanged.";

  const loginRequiredDialog = (
    status?: string,
  ): ApplyDialog => ({
    kind: "login",
    title: "AMIS login required",
    message:
      status === "wrong_route"
        ? "Open the AMIS student enrollment page, then try again."
        : status === "session_expired"
          ? "Your AMIS session expired. Log in to AMIS again, then try again."
          : AMIS_LOGIN_REQUIRED_MESSAGE,
  });

  function isAuthErrorMessage(value: unknown): boolean {
    return /wrong route|open the amis student enrollment|log\s*in|login|session expired|not logged in/i.test(
      String(value ?? ""),
    );
  }

  // Clear stale login / wrong-route / expired-session dialogs and notices the
  // moment AMIS login succeeds; unrelated validation or apply errors stay.
  function clearAuthErrorsForLogin() {
    if (
      applyDialog &&
      (applyDialog.kind === "login" ||
        isAuthErrorMessage(applyDialog.title) ||
        isAuthErrorMessage(applyDialog.message) ||
        isAuthErrorMessage(applyDialog.errorSummary))
    ) {
      applyDialog = null;
      applyInFlight = false;
      if (
        applyFlowState === "error" ||
        applyFlowState === "cancelled" ||
        applyFlowState === "checking_auth"
      ) {
        transitionApply("idle", { reason: "login_succeeded" });
      }
      logApply("auth", {
        runId: applyRunId || "login",
        step: "login_cleared",
        reason: "authenticated",
      });
    }
    if (applyNoticeMessage && isAuthErrorMessage(applyNoticeMessage)) {
      applyNoticeMessage = "";
    }
  }

  function applyErrorDialog(
    title: string,
    message: string,
    result?: Record<string, unknown>,
  ): ApplyDialog {
    const failedItems = Array.isArray(result?.failedItems)
      ? (result.failedItems as { courseCode?: string; section?: string; reason?: string }[])
      : [];
    const errorSummary = failedItems.length
      ? `${failedItems.length} course(s) quarantined: ${failedItems
          .map(
            (item) =>
              `${item.courseCode ?? "Unknown"} ${item.section ?? ""} (${item.reason ?? "failed"})`,
          )
          .join("; ")}`
      : `Run ${applyRunId || "none"} failed${typeof result?.code === "string" ? ` (${result.code})` : ""}.`;
    applyDialog = {
      kind: "error",
      title,
      message,
      errorSummary: redactApplyText(errorSummary),
    };
    applyDialog.diagnostics = buildApplyDiagnostics(result);
    return applyDialog;
  }

  async function beginApplyAuthCheck() {
    applyAttemptSeq += 1;
    const attempt = applyAttemptSeq;
    abortApplyRequest();
    applyNoticeMessage = "";
    applyStartedAt = Date.now();
    applyRunId = `rtba-auth-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const controller = new AbortController();
    applyAbort = controller;
    const bridgePresent = hasGradeSimBridge();
    transitionApply("checking_auth", { runId: applyRunId, bridgePresent });
    if (bridgePresent) {
      applyDialog = {
        kind: "checking",
        title: "Checking AMIS login",
        message: "Confirming your AMIS session through GradeSim.",
      };
    } else {
      applyDialog = null;
      applyNoticeMessage = MISSING_BRIDGE_MESSAGE;
      logApplyError("auth", "GradeSim extension bridge is not connected.", {
        runId: applyRunId,
        reason: "missing_bridge",
      });
      transitionApply("error", { runId: applyRunId, reason: "missing_bridge" });
      return;
    }
    try {
      const result = await requestAmisAuthStatus({
        requestId: applyRunId,
        timeoutMs: AMIS_AUTH_TIMEOUT_MS,
        signal: controller.signal,
        missingBridge: !bridgePresent,
      });
      if (attempt !== applyAttemptSeq || result.cancelled) return;
      logApply("auth", {
        runId: applyRunId,
        elapsedMs: Date.now() - applyStartedAt,
        status: result.status,
        code: result.code,
        reason: result.ok && result.loggedIn ? "authenticated" : result.status || "not_authenticated",
        timedOut: Boolean(result.timedOut),
        missingBridge: Boolean(result.missingBridge),
      });
      if (result.ok && result.loggedIn) {
        applyNoticeMessage = "";
        applyDialog = {
          kind: "confirm",
          title: "Apply Schedule to AMIS?",
          message:
            "Continuing will remove your current AMIS schedule/bookmarked courses and replace it with the applied planner schedule. Bookmarked AMIS schedule will be replaced. Do you want to continue?",
        };
        transitionApply("confirming", { runId: applyRunId, bridgePresent });
        return;
      }
      if (
        !result.timedOut &&
        !result.missingBridge &&
        (result.status === "wrong_route" || !result.loggedIn)
      ) {
        const status = result.status || "not_logged_in";
        logApplyError("auth", result.error || AMIS_LOGIN_REQUIRED_MESSAGE, {
          runId: applyRunId,
          reason: status,
          code: result.code,
        });
        applyNoticeMessage = "";
        applyDialog = loginRequiredDialog(status);
        transitionApply("error", { runId: applyRunId, reason: status });
        return;
      }
      logApplyError("auth", result.error || "AMIS login check timed out", {
        runId: applyRunId,
        timedOut: Boolean(result.timedOut),
        missingBridge: !bridgePresent || Boolean(result.missingBridge),
        code: result.code,
      });
      if (!bridgePresent || result.missingBridge) {
        applyDialog = null;
        applyNoticeMessage = MISSING_BRIDGE_MESSAGE;
        if (applyFlowState !== "error") {
          transitionApply("error", { runId: applyRunId, reason: "missing_bridge" });
        }
      } else {
        applyNoticeMessage = "";
        applyErrorDialog(
          "Could not check AMIS login",
          result.error ||
            "Timed out checking your AMIS login through GradeSim. Open AMIS to log in, then try again.",
          result as unknown as Record<string, unknown>,
        );
        transitionApply("error", {
          runId: applyRunId,
          reason: result.timedOut ? "auth_timeout" : "auth_failed",
        });
      }
    } catch (error) {
      if (attempt !== applyAttemptSeq) return;
      const message =
        error instanceof Error ? error.message : "Could not check AMIS login.";
      logApplyError("auth", error, { runId: applyRunId, reason: "exception" });
      if (!bridgePresent) {
        applyDialog = null;
        applyNoticeMessage = MISSING_BRIDGE_MESSAGE;
        if (applyFlowState !== "error") {
          transitionApply("error", { runId: applyRunId, reason: "missing_bridge" });
        }
      } else {
        applyErrorDialog("Could not check AMIS login", message);
        transitionApply("error", { runId: applyRunId, reason: "auth_exception" });
      }
    } finally {
      if (applyAbort === controller) applyAbort = null;
    }
  }

  function openApplyToAmis() {
    applyNoticeMessage = "";
    if (applyFlowState === "applying") {
      // A cleared in-flight flag means the previous run was abandoned (for
      // example the AMIS tab closed); never let that stale state eat clicks.
      if (applyInFlight) return;
      applyAttemptSeq += 1;
      abortApplyRequest();
      applyDialog = null;
      transitionApply("idle", { reason: "stale_applying_reset" });
    }
    if (applyFlowState === "checking_auth") {
      // Never let a stale auth check keep Apply locked.
      applyAttemptSeq += 1;
      abortApplyRequest();
      applyDialog = null;
      applyInFlight = false;
      transitionApply("idle", { reason: "stale_auth_reset" });
    }
    const sections = plan?.sections ?? [];
    const validation = validateApplySections(sections, plan?.termId ?? null);
    if (!validation.ok) {
      logApplyError("validation", validation.message, { title: validation.title });
      transitionApply("error", { reason: "validation" });
      applyDialog = {
        kind: "warning",
        title: validation.title,
        message: validation.message,
      };
      return;
    }
    applyDialog = {
      kind: "confirm",
      title: "Apply Schedule to AMIS?",
      message:
        "Continuing will remove your current AMIS schedule/bookmarked courses and replace it with the applied planner schedule. Bookmarked AMIS schedule will be replaced. Do you want to continue?",
    };
    transitionApply("confirming", { reason: "confirm" });
  }

  function closeApplyDialog() {
    if (applyFlowState === "applying" && applyInFlight) return;
    const authPending =
      applyAbort !== null &&
      (applyDialog?.kind === "checking" || applyNoticeMessage !== "");
    if (applyFlowState === "checking_auth" || authPending) {
      applyAttemptSeq += 1;
      abortApplyRequest();
      transitionApply("cancelled", { reason: "closed-during-auth-check" });
    } else if (applyFlowState === "confirming") {
      transitionApply("cancelled", { reason: "overwrite-confirmation-cancelled" });
    }
    applyDialog = null;
    applyInFlight = false;
  }

  async function confirmApplyToAmis() {
    if (!plan) {
      closeApplyDialog();
      return;
    }
    if (applyFlowState !== "confirming") return;
    // First runId wins rapid double clicks while a request is in flight.
    if (applyInFlight) return;
    const validation = validateApplySections(plan.sections, plan.termId ?? null);
    if (!validation.ok) {
      applyErrorDialog(validation.title, validation.message);
      transitionApply("error", { reason: "validation_changed" });
      return;
    }
    const payload = buildApplyPayload(plan, applyableSections);
    if (!payload) {
      applyDialog = {
        kind: "warning",
        title: "Nothing to apply",
        message:
          "Add at least one scheduled course to your plan before applying it to AMIS.",
      };
      transitionApply("error", { reason: "empty_payload" });
      return;
    }
    applyDialog = null;
    applyInFlight = true;
    applyStartedAt = Date.now();
    if (!hasGradeSimBridge()) {
      applyInFlight = false;
      applyNoticeMessage = MISSING_BRIDGE_MESSAGE;
      transitionApply("error", { reason: "missing_bridge" });
      return;
    }
    const requestId = `rtba-apply-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    applyRunId = requestId;
    const controller = new AbortController();
    applyAbort = controller;
    transitionApply("applying", {
      runId: requestId,
      requestId,
      term: payload.term,
      courses: payload.courses.length,
    });
    toastStore.show("Applying schedule to AMIS…", "info");
    try {
      const result = await requestAmisApply(payload, {
        requestId,
        signal: controller.signal,
        onProgress: (progress) =>
          logApply("progress", {
            runId: requestId,
            step: "progress",
            status: progress.status,
            reason: progress.status || "applying",
            message: progress.message,
          }),
      });
      if (controller.signal.aborted) return;
      logApply("apply", {
        runId: requestId,
        step: "result",
        elapsedMs: Date.now() - applyStartedAt,
        ok: Boolean(result.ok),
        status: result.status,
        code: result.code,
        reason: result.ok ? "success" : result.code || result.status || "apply_failed",
        failedItems: result.failedItems,
      });
      if (result.ok && !(result.failedItems?.length)) {
        transitionApply("success", {
          runId: requestId,
          requestId,
          status: result.status ?? "success",
          code: result.code ?? "SUCCESS",
        });
        applyDialog = {
          kind: "success",
          title: "Schedule applied to AMIS",
          message:
            result.message ||
            "Your planner schedule is now Bookmarked in AMIS Active Enlistment.",
        };
        toastStore.show("Schedule applied to AMIS", "success");
        return;
      }
      if (result.cancelled) {
        transitionApply("cancelled", {
          runId: requestId,
          requestId,
          reason: "apply-cancelled",
        });
        return;
      }
      if (result.code === "BRIDGE_MISSING") {
        applyDialog = null;
        applyNoticeMessage = MISSING_BRIDGE_MESSAGE;
        transitionApply("error", {
          runId: requestId,
          requestId,
          reason: "missing_bridge",
        });
        return;
      }
      // An extension reload/update invalidates the content script in an
      // already-open tab. The stale script reports BRIDGE_UNREACHABLE until the
      // page is refreshed; reload once so the current extension re-injects its
      // bridge instead of showing a repeating "could not reach background" error.
      if (result.code === "BRIDGE_UNREACHABLE") {
        try {
          const reloadKey = "gradesimApplyBridgeReloadAt";
          const lastReloadAt = Number(sessionStorage.getItem(reloadKey) || 0);
          if (!lastReloadAt || Date.now() - lastReloadAt > 15000) {
            sessionStorage.setItem(reloadKey, String(Date.now()));
            logApply("apply", {
              runId: requestId,
              step: "recovery",
              reason: "reload_for_bridge_unreachable",
            });
            window.location.reload();
            return;
          }
        } catch {
          /* fall through to the error dialog */
        }
      }
      logApplyError("apply", result.error || "Schedule application failed.", {
        runId: requestId,
        status: result.status,
        code: result.code,
        timedOut: Boolean(result.timedOut),
        reason: result.code || (result.timedOut ? "timeout" : "apply_failed"),
        failedItems: result.failedItems,
      });
      if (
        (result.loggedOut || result.error === AMIS_LOGIN_REQUIRED_MESSAGE) &&
        !(result.failedItems?.length)
      ) {
        applyDialog = loginRequiredDialog(result.status || "not_logged_in");
        transitionApply("error", {
          runId: requestId,
          requestId,
          code: result.code || "LOGIN_REQUIRED",
          reason: "logged_out",
        });
      } else {
        const partial = Boolean(result.failedItems?.length) || result.status === "partial";
        const title = partial
          ? "Schedule partially applied"
          : result.timedOut
            ? "Apply to AMIS timed out"
            : "Could not apply schedule";
        const message =
          result.error ||
          (partial
            ? result.message || "New schedule application done with quarantined courses."
            : "Schedule application failed. Check AMIS and try again.");
        applyErrorDialog(title, message, result as unknown as Record<string, unknown>);
        transitionApply("error", {
          runId: requestId,
          requestId,
          reason: partial
            ? "partial_apply"
            : result.timedOut
              ? "timeout"
              : "apply_failed",
        });
      }
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Schedule application failed.";
      logApplyError("apply", error, {
        runId: requestId,
        reason: "exception",
        step: "apply",
      });
      applyErrorDialog("Could not apply schedule", message);
      transitionApply("error", {
        runId: requestId,
        requestId,
        reason: "exception",
      });
    } finally {
      if (applyAbort === controller) applyAbort = null;
      applyInFlight = false;
      logApply("cleanup", {
        runId: requestId,
        step: "cleanup",
        reason: "apply_finished",
        overlayCleared: true,
      });
    }
  }

  // Lifecycle cleanup: cancel transient auth/confirmation overlays when the
  // page is hidden/unloaded or loses focus. An in-flight AMIS apply keeps its
  // lock until its own finally block resolves so AMIS automation is not
  // interrupted mid-mutation.
  function cleanupApplyUiForLifecycle(reason: string) {
    if (applyFlowState === "checking_auth" || applyFlowState === "confirming") {
      applyAttemptSeq += 1;
      abortApplyRequest();
      applyDialog = null;
      applyInFlight = false;
      transitionApply("cancelled", { reason: `lifecycle_${reason}` });
      clearApplyUi();
    } else if (applyFlowState !== "applying") {
      applyDialog = null;
      clearApplyUi();
    }
    logApply("cleanup", {
      step: "lifecycle",
      reason,
      flowState: applyFlowState,
      overlayCleared: true,
    });
  }

  $effect(() => {
    if (!applyDialog || !applyCancelButton) return;
    applyCancelButton.focus();
  });

  $effect(() => {
    const onBlur = () => cleanupApplyUiForLifecycle("blur");
    const onPageHide = () => cleanupApplyUiForLifecycle("pagehide");
    const onVisibilityChange = () => {
      if (document.hidden) cleanupApplyUiForLifecycle("visibility_hidden");
    };
    window.addEventListener("blur", onBlur);
    window.addEventListener("pagehide", onPageHide);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("pagehide", onPageHide);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  });

  // Watchdog for the native Apply button: keep aria state in sync after
  // Svelte remounts or sibling UI mutations, but never fight an active apply
  // lock (applying + in-flight) or enable the button mid-run.
  $effect(() => {
    if (typeof document === "undefined" || typeof MutationObserver === "undefined") return;
    const selector = '[data-gradesim-apply-native="true"]';
    const syncButton = () => {
      const button = document.querySelector<HTMLButtonElement>(selector);
      if (!button) return;
      const locked = applyFlowState === "applying" && applyInFlight;
      const busy = applyFlowState === "checking_auth" || applyFlowState === "applying";
      if (button.disabled !== locked) button.disabled = locked;
      const ariaDisabled = locked ? "true" : "false";
      if (button.getAttribute("aria-disabled") !== ariaDisabled) {
        button.setAttribute("aria-disabled", ariaDisabled);
      }
      const ariaBusy = busy ? "true" : "false";
      if (button.getAttribute("aria-busy") !== ariaBusy) {
        button.setAttribute("aria-busy", ariaBusy);
      }
    };
    syncButton();
    const observer = new MutationObserver(() => {
      const button = document.querySelector<HTMLButtonElement>(selector);
      if (!button) return;
      const locked = applyFlowState === "applying" && applyInFlight;
      if (locked && button.disabled && button.getAttribute("aria-busy") === "true") return;
      syncButton();
    });
    try {
      observer.observe(document.documentElement || document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["disabled", "aria-disabled", "aria-busy", "data-gradesim-apply-native"],
      });
    } catch {
      // Optional watchdog.
    }
    return () => observer.disconnect();
  });

  // Mirror the extension's AMIS login marker and react to login changes.
  $effect(() => {
    if (typeof document === "undefined") return;
    syncAmisAuthMarker();
    const observer = new MutationObserver(() => syncAmisAuthMarker());
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: [
        "data-gradesim-auth",
        "data-gradesim-auth-status",
        "data-gradesim-connected",
      ],
    });
    return () => observer.disconnect();
  });

  // Closing the applying AMIS tab restarts the planner: clear dialogs/locks
  // and keep the planner usable without reloading the page.
  $effect(() => {
    if (typeof window === "undefined") return;
    const onPlannerRestart = (event: MessageEvent) => {
      if (event.source !== window) return;
      const data = event.data as { type?: string } | null;
      if (!data || data.type !== "GRADESIM_PLANNER_RESTART") return;
      try {
        applyAttemptSeq += 1;
        abortApplyRequest();
        clearApplyUi();
        applyDialog = null;
        applyNoticeMessage = "";
        if (applyFlowState !== "idle") {
          transitionApply("idle", { reason: "planner_restart" });
        }
        authRefreshNonce += 1;
      } catch {
        // Restart is best effort and must never throw.
      }
    };
    window.addEventListener("message", onPlannerRestart);
    return () => window.removeEventListener("message", onPlannerRestart);
  });

  onDestroy(() => {
    applyAttemptSeq += 1;
    abortApplyRequest();
    clearApplyUi();
    if (diagnosticsCopiedTimer) clearTimeout(diagnosticsCopiedTimer);
    diagnosticsCopiedTimer = null;
    applyDialog = null;
    applyInFlight = false;
  });

  // --- Rename -------------------------------------------------------------
	let renaming = $derived.by(() => {
		void plan?.id;
		return false;
	});
	let renameDraft = $state('');

	function deletePlan(tabPlan: { id: string; label: string; sections: unknown[] }) {
		const count = tabPlan.sections.length;
		if (
			count > 0 &&
			!window.confirm(
				`Delete ${tabPlan.label}? Its ${count} ${count === 1 ? 'class' : 'classes'} will be removed from this device.`
			)
		) {
			return;
		}
		plannerStore.deletePlan(tabPlan.id);
	}

	function onEscape() {
		if (applyFlowState === 'applying' && applyInFlight) return;
		if (applyDialog) {
			closeApplyDialog();
			return;
		}
		const el = document.activeElement;
		if (el instanceof HTMLInputElement && screenEl?.contains(el)) {
			if (renaming) {
				renaming = false;
			} else if (el.type === 'search' && el.value) {
				el.value = '';
				el.dispatchEvent(new Event('input', { bubbles: true }));
			} else {
				el.blur();
			}
			return;
		}
		close();
	}

	async function startRename(tabPlan?: { id: string; label: string }) {
		const target = tabPlan ?? plan;
		if (!target) return;
		if (plan?.id !== target.id) {
			plannerStore.selectPlan(target.id);
			// Switching plans clears renaming; wait a tick before enabling it.
			await tick();
		}
		renameDraft = target.label;
		renaming = true;
	}

	function commitRename() {
		if (!plan) return;
		plannerStore.renamePlan(plan.id, renameDraft);
		renaming = false;
	}

	function onRenameKeydown(event: KeyboardEvent) {
		if (event.key === 'Enter') commitRename();
		else if (event.key === 'Escape') renaming = false;
	}

	// Focus + select the rename field the moment it appears.
	function autofocus(node: HTMLInputElement) {
		node.focus();
	}

	onMount(async () => {
		await termStore.init();
		plannerStore.init();
		plannerStore.ensurePlanForActiveTerm();
	});

	$effect(() => {
		if (!screenEl) return;
		return trapFocus(screenEl, { onEscape });
	});
</script>

<svelte:window onkeydown={onHistoryKeydown} />

<div
	bind:this={screenEl}
	class="planner-screen"
	role="dialog"
	aria-modal="true"
	aria-labelledby="planner-screen-title"
	data-apply-state={applyFlowState}
	in:fly={fullScreenReveal(reducedMotion.current)}
>
	<header class="planner-header">
		<button
			type="button"
			class="planner-back"
			onclick={close}
			aria-label={embedded ? 'Close planner' : 'Back to map'}
			title={embedded ? 'Close planner' : 'Back to map'}
		>
			<ChevronLeft size={18} aria-hidden="true" />
			<span>{embedded ? 'Close planner' : 'Back to map'}</span>
		</button>
		<h1 class="planner-title" id="planner-screen-title">Class Planner</h1>
		{#if termStore.terms.length > 0}
			<TermSelector variant="chip" />
		{/if}
		{#if plan}
			<div class="planner-actions">
				<button
					type="button"
					class="planner-action"
					onclick={copyShareLink}
					disabled={!hasSchedule}
					aria-label="Share plan"
					title={hasSchedule ? 'Copy a link that reopens this plan' : 'Add a scheduled class first'}
				>
					<Share2 size={15} aria-hidden="true" />
					<span>Share</span>
				</button>
				<a class="planner-action" href={friendsHref} title="See when your friends are free">
					<Users size={15} aria-hidden="true" />
					<span>Friends</span>
				</a>
				<button
					type="button"
					class="planner-action"
					onclick={downloadIcs}
					disabled={!hasSchedule}
					aria-label="Add to Google Calendar"
					title={hasSchedule
						? 'Downloads an .ics file you can import into Google Calendar, Apple Calendar, or Outlook'
						: 'Add a scheduled class first'}
				>
					<GoogleCalendarIcon size={15} />
					<span class="planner-action__label">Add to Google Calendar</span>
					<span class="planner-action__short">Calendar</span>
				</button>
				<button
					type="button"
					class="planner-action"
					onclick={saveAsImage}
					disabled={!hasSchedule || exportingImage}
					aria-label="Save image"
					title={hasSchedule ? 'Download the timetable as an image' : 'Add a scheduled class first'}
				>
					<ImageDown size={15} aria-hidden="true" />
					<span class="planner-action__label">
						{exportingImage ? 'Saving…' : 'Save image'}
					</span>
					<span class="planner-action__short">
						{exportingImage ? 'Saving…' : 'Image'}
					</span>
				</button>
				{#if gradesimUrl}
					<a
						class="planner-action"
						href={gradesimUrl}
						target="_blank"
						rel="external noopener"
						title="Add these courses to this term in your GradeSim plan"
						onclick={(event) => {
							const payload = embedded && onOpenGradeSim && plan ? gradesimTakePayload(plan) : null;
							if (!payload) return;
							event.preventDefault();
							onOpenGradeSim(payload);
						}}
					>
						<GraduationCap size={15} aria-hidden="true" />
						<span class="planner-action__label">Open in GradeSim</span>
						<span class="planner-action__short">GradeSim</span>
					</a>
				{/if}
			</div>
		{/if}
	</header>

	{#if applyNoticeMessage}
		<p class="apply-notice" role="status" data-apply-notice="true">{applyNoticeMessage}</p>
	{/if}

	<details class="planner-notice">
		<summary class="planner-disclaimer">
			<span class="planner-disclaimer__text">
				{COURSE_CHANGE_DISCLAIMER}{changeOfMatriculationLabel(termStore.activeTermId)
					? ` (${changeOfMatriculationLabel(termStore.activeTermId)})`
					: ''}
			</span>
		</summary>
		<p class="planner-save-note" role="note">
			Plans save automatically on this device. Use <strong>Share</strong> to copy a link you can
			reopen anywhere or send to someone, or <strong>Friends</strong> to compare schedules with a group.
		</p>
		<p class="planner-save-note" role="note">
			<strong>Why a class may be missing from your day's stops.</strong>
			{ROOM_SCHEDULE_SCOPE_NOTE}
		</p>
	</details>

	<div class="planner-top-tools">
		<div
			class="flex flex-wrap gap-2 text-[0.8125rem]"
			data-amis-connect
			data-term={plan?.termId ?? termStore.activeTermId}
		>
			<a
				class="underline underline-offset-[0.15em]"
				href="https://gradesim.uplb.tools"
				target="_blank"
				rel="noopener"
			>
				Install GradeSim to see professors from your AMIS session.
			</a>
			<span>Imported names stay on this device.</span>
		</div>
		<div class="planner-history" aria-label="Planner history">
			<button
				type="button"
				class="planner-history-btn"
				onclick={undoPlannerChange}
				disabled={!plannerStore.canUndo}
				aria-label="Undo last planner change"
				title="Undo the last planner change (Ctrl+Z)"
			>
				Undo (Ctrl + Z)
			</button>
			<button
				type="button"
				class="planner-history-btn"
				onclick={redoPlannerChange}
				disabled={!plannerStore.canRedo}
				aria-label="Redo last planner change"
				title="Redo the last undone planner change (Ctrl+Y)"
			>
				Redo (Ctrl + Y)
			</button>
			<button
				type="button"
				class="planner-action planner-action--apply"
				data-gradesim-apply-native="true"
				onclick={openApplyToAmis}
				disabled={applyFlowState === 'applying' && applyInFlight}
				aria-label="Apply to AMIS"
				aria-busy={applyFlowState === 'checking_auth' || applyFlowState === 'applying'}
				title="Replace your AMIS schedule with this plan"
			>
				<Send size={15} aria-hidden="true" />
				<span class="planner-action__label">Apply to AMIS</span>
				<span class="planner-action__short">Apply</span>
			</button>
		</div>
	</div>

	<div class="planner-tabs" role="tablist" aria-label="Plans">
		{#each plannerStore.plansForTerm as tabPlan (tabPlan.id)}
			<div
				class="planner-tab-item"
				class:planner-tab-item--active={tabPlan.id === plan?.id}
				{@attach (tab) => {
					if (tabPlan.id === plan?.id) {
						tab.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
					}
				}}
			>
				{#if renaming && tabPlan.id === plan?.id}
					<input
						class="planner-tab planner-tab--rename"
						bind:value={renameDraft}
						onkeydown={onRenameKeydown}
						onblur={commitRename}
						use:autofocus
						aria-label="Rename plan"
						maxlength="40"
					/>
				{:else}
					<button
						type="button"
						role="tab"
						class="planner-tab"
						aria-selected={tabPlan.id === plan?.id}
						onclick={() => plannerStore.selectPlan(tabPlan.id)}
						ondblclick={() => startRename(tabPlan)}
					>
						<span class="planner-tab__name">{tabPlan.label}</span>
						{#if sharedPlanIds.has(tabPlan.id)}
							<Users size={12} class="ml-1.5" aria-label="Shared with friends" />
						{/if}
					</button>
					<div class="planner-tab__actions">
						<button
							type="button"
							class="planner-tab__action"
							onclick={() => startRename(tabPlan)}
							aria-label="Rename {tabPlan.label}"
							title="Rename"
						>
							<Pencil size={12} aria-hidden="true" />
						</button>
						<button
							type="button"
							class="planner-tab__action"
							onclick={() => plannerStore.duplicatePlan(tabPlan.id)}
							aria-label="Duplicate {tabPlan.label}"
							title="Duplicate"
						>
							<Copy size={12} aria-hidden="true" />
						</button>
						<button
							type="button"
							class="planner-tab__action planner-tab__action--danger"
							onclick={() => deletePlan(tabPlan)}
							aria-label="Delete {tabPlan.label}"
							title="Delete plan"
						>
							<Trash2 size={12} aria-hidden="true" />
						</button>
					</div>
				{/if}
			</div>
		{/each}
		<div class="planner-tab__tools">
			<button
				type="button"
				class="planner-tab__tool"
				onclick={() => plannerStore.createPlan()}
				aria-label="New plan"
			>
				<Plus size={16} aria-hidden="true" />
			</button>
		</div>
	</div>

	<div class="planner-body" class:planner-body--no-side={!plan || plan.sections.length === 0}>
		<PlannerCourseSearch {externalProgram} />

		<svelte:boundary>
			{#snippet pending()}
				<PlannerGrid
					sections={plan?.sections ?? []}
					conflicts={plannerStore.conflicts}
					alternatives={[]}
					resolvedAlternativeCourses={[]}
					onremove={plannerStore.removeOffering}
					onopenroom={openRoom}
					onswap={swapSection}
				/>
			{/snippet}
			{@const classes = await courseClasses}
			<PlannerGrid
				sections={plan?.sections ?? []}
				conflicts={plannerStore.conflicts}
				alternatives={classes.rows}
				resolvedAlternativeCourses={classes.resolvedCourses}
				onremove={plannerStore.removeOffering}
				onopenroom={openRoom}
				onswap={swapSection}
			/>
		</svelte:boundary>

		{#if plan && plan.sections.length > 0}
			<section class="planner-side" aria-label="Plan details">
				<h2 class="planner-side__heading">
					Sections ({offerings.length})
					{#if plannerStore.conflicts.length > 0}
						<span class="planner-conflict-badge" role="status">
							{conflictPairs.length} conflict{conflictPairs.length === 1 ? '' : 's'}
						</span>
					{:else if plan && plan.sections.length > 0}
						<span class="planner-conflict-badge planner-conflict-badge--clear" role="status">
							All clear
						</span>
					{/if}
				</h2>
				{#if conflictPairs.length > 0}
					<ul class="planner-conflicts">
						{#each conflictPairs as pair (pair.label)}
							<li>
								<strong>{pair.label}</strong>,
								{pair.days.join('/')}
								{pair.range}
							</li>
						{/each}
					</ul>
				{/if}
				<p class="planner-side__hint" role="note">
					Imported professors stay on this device. Notes you type below sync to your account when
					you're signed in.
				</p>
				<ul class="planner-offerings">
					{#each courseGroups as group (group.key)}
						<li class="planner-offering planner-offering--group">
							<div class="planner-offering__head">
								<div class="planner-offering__main">
									<span class="planner-offering__course">
										{group.courseCode}
									</span>
									{#if group.title}
										<span class="planner-offering__title">{group.title}</span>
									{/if}
								</div>
								<button
									type="button"
									class="planner-offering__remove"
									onclick={() =>
										plannerStore.removeOffering(group.courseCode, group.sections[0]?.section ?? '')}
								>
									Remove
								</button>
							</div>
							<ul class="planner-offering__parts">
								{#each group.sections as s (s.type + s.section)}
									<li class="planner-offering__part planner-offering__part--with-note">
										<div class="planner-offering__part-head">
											<span class="planner-offering__part-type">
												{formatSectionType(s.type)}
											</span>
											<span class="planner-offering__part-section">
												{s.section}
											</span>
											<span class="planner-offering__part-time">
												{(s.schedule ?? []).map(formatScheduleShort).join(', ')}{s.roomCode
													? ` in ${s.roomCode}`
													: isNoRoomNeededClassType(s.type)
														? ' (no room needed)'
														: ' (room TBA)'}
											</span>
										</div>
										<AmisInstructor
											term={plan?.termId ?? null}
											course={s.courseCode}
											section={s.section}
											type={s.type}
											initials={s.instructorInitials}
										/>
										<input
											type="text"
											class="planner-offering__part-note"
											placeholder="Professor (e.g. Dr. Santos)"
											aria-label="Professor for {group.courseCode} {s.type} {s.section}"
											value={s.note ?? ''}
											oninput={(e) =>
												plannerStore.updateSectionNote(
													s.courseCode,
													s.section,
													s.type ?? 'Class',
													e.currentTarget.value
												)}
										/>
									</li>
								{/each}
							</ul>
						</li>
					{/each}
				</ul>

				{#if courseGroups.length > 1}
					<svelte:boundary>
						{#snippet pending()}{/snippet}
						{@const classes = await courseClasses}
						<PlannerFindSchedule
							rows={classes.rows}
							courseCodes={[...new Set(courseGroups.map((g) => g.courseCode))]}
							onpick={useSchedule}
						/>
					</svelte:boundary>
				{/if}

				{#if unscheduled.length > 0}
					<h2 class="planner-side__heading">Unscheduled (TBA)</h2>
					<ul class="planner-plain-list">
						{#each unscheduled as s (s.courseCode + s.section + s.type)}
							<li>{s.courseCode} {s.type} {s.section}</li>
						{/each}
					</ul>
				{/if}

				{#if noRoomNeeded.length > 0}
					<h2 class="planner-side__heading">No room needed</h2>
					<ul class="planner-plain-list">
						{#each noRoomNeeded as s (s.courseCode + s.section + s.type)}
							<li>{s.courseCode} {s.type} {s.section}</li>
						{/each}
					</ul>
				{/if}

				{#if staleSections.length > 0}
					<h2 class="planner-side__heading">Not offered this term</h2>
					<ul class="planner-plain-list planner-plain-list--stale">
						{#each staleSections as s (s.courseCode + s.section + s.type)}
							<li>{s.courseCode} {s.type} {s.section}</li>
						{/each}
					</ul>
				{/if}

				<svelte:boundary>
					{@const exams = planFinals(await finals)}
					{#if exams.length > 0}
						<h2 class="planner-side__heading">Final exams</h2>
						<FinalExamsList {exams} showRoom={true} />
						<p class="planner-finals-note">{FINALS_SCOPE_NOTE}</p>
					{/if}
				</svelte:boundary>
			</section>
		{/if}
	</div>

	{#if applyFlowState === 'applying' && applyInFlight}
		<div
			class="apply-dialog-layer apply-dialog-layer--progress"
			data-apply-overlay="true"
			data-apply-state="applying"
		>
			<div
				class="apply-progress"
				role="status"
				aria-live="polite"
				aria-label="Applying schedule to AMIS"
			>
				<span class="apply-progress__spinner" aria-hidden="true"></span>
				<h2 class="apply-progress__title">Applying schedule to AMIS…</h2>
				<p class="apply-progress__message">
					Please wait while GradeSim replaces your Bookmarked schedule in AMIS. Do not close or
					refresh AMIS.
				</p>
			</div>
		</div>
	{/if}

  {#if applyDialog}
    <div
      class="apply-dialog-layer"
      data-apply-dialog={applyDialog.kind}
      data-apply-state={applyFlowState}
    >
      <button
        type="button"
        class="apply-dialog-overlay"
        aria-label="Close dialog"
        onclick={closeApplyDialog}
      ></button>
      <div
        class="apply-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="apply-dialog-title"
        aria-describedby="apply-dialog-message"
      >
        <h2 class="apply-dialog__title" id="apply-dialog-title">
          {applyDialog.title}
        </h2>
        <p class="apply-dialog__message" id="apply-dialog-message">
          {applyDialog.message}
        </p>
        {#if applyDialog.errorSummary}
          <p
            class="apply-dialog__summary"
            data-apply-error-summary="true"
            id="apply-dialog-summary"
          >
            {applyDialog.errorSummary}
          </p>
        {/if}
        <div class="apply-dialog__actions">
          {#if applyDialog.kind === "confirm"}
            <button
              type="button"
              class="apply-dialog__button apply-dialog__button--cancel"
              onclick={closeApplyDialog}
              bind:this={applyCancelButton}
            >
              Cancel
            </button>
            <button
              type="button"
              class="apply-dialog__button apply-dialog__button--confirm"
              onclick={() => void confirmApplyToAmis()}
            >
              Yes, Continue
            </button>
          {:else if applyDialog.kind === "checking"}
            <button
              type="button"
              class="apply-dialog__button apply-dialog__button--cancel"
              onclick={closeApplyDialog}
              bind:this={applyCancelButton}
            >
              Cancel
            </button>
          {:else if applyDialog.kind === "login"}
            <a
              class="apply-dialog__button apply-dialog__button--cancel"
              href={AMIS_ORIGIN}
              target="_blank"
              rel="noopener noreferrer"
            >
              Open AMIS
            </a>
            <button
              type="button"
              class="apply-dialog__button apply-dialog__button--confirm"
              onclick={() => void beginApplyAuthCheck()}
              bind:this={applyCancelButton}
            >
              Try Again
            </button>
          {:else if applyDialog.kind === "error"}
            <button
              type="button"
              class="apply-dialog__button apply-dialog__button--cancel"
              onclick={() => void copyApplyDiagnostics()}
              data-apply-copy-diagnostics="true"
            >
              {diagnosticsCopied ? "Diagnostics Copied" : "Copy Diagnostics"}
            </button>
            <button
              type="button"
              class="apply-dialog__button apply-dialog__button--confirm"
              onclick={() => void beginApplyAuthCheck()}
              data-apply-retry="true"
            >
              Retry
            </button>
            <button
              type="button"
              class="apply-dialog__button apply-dialog__button--cancel"
              onclick={closeApplyDialog}
              bind:this={applyCancelButton}
            >
              Close
            </button>
          {:else}
            <button
              type="button"
              class="apply-dialog__button apply-dialog__button--cancel"
              onclick={closeApplyDialog}
              bind:this={applyCancelButton}
            >
              Close
            </button>
          {/if}
        </div>
      </div>
    </div>
  {/if}
</div>

<style>
	.planner-screen {
		/* Shrinkable (flex 1 1) + min-width 0: the .ui-layer parent is a row flex
       pinned to the viewport, so a shrink-0 child inherits its widest row's
       min-content width and pushes the page sideways on phones. Inner rows
       (tabs, week grid) own their horizontal scrolling; the root never does. */
		flex: 1 1 auto;
		align-self: stretch;
		min-width: 0;
		min-height: 0;
		max-width: 100%;
		overflow-x: clip;
		display: flex;
		flex-direction: column;
		background-color: var(
			--map-chrome-surface,
			var(--theme-surface-translucent, rgba(255, 255, 255, 0.98))
		);
		pointer-events: auto;
	}

	.planner-header {
		display: flex;
		flex-shrink: 0;
		align-items: center;
		gap: 0.5rem;
		min-width: 0;
		padding: calc(env(safe-area-inset-top, 0px) + 0.375rem) 0.625rem 0.375rem;
		border-bottom: 1px solid var(--map-chrome-border, var(--theme-border-strong, hsl(0, 0%, 58%)));
	}

	/* The chip ships flex: 0 0 auto; let it shrink here (its label already
     ellipsizes) so the header row fits 320-375px without clipping actions. */
	.planner-header :global(.term-filter-chip) {
		flex-shrink: 1;
	}

	.planner-back {
		all: unset;
		box-sizing: border-box;
		display: inline-flex;
		flex: 0 0 auto;
		align-items: center;
		gap: 0.125rem;
		min-height: 2rem;
		padding: 0.25rem 0.375rem 0.25rem 0.125rem;
		border-radius: 0.5rem;
		color: var(--theme-accent-text, hsl(5, 53%, 32%));
		cursor: pointer;
		font: inherit;
		font-size: 0.9375rem;
		font-weight: 600;
		touch-action: manipulation;
	}

	.planner-back:hover,
	.planner-back:focus-visible {
		background-color: var(--theme-accent-soft, hsl(5, 53%, 96%));
	}

	.planner-back:focus-visible {
		outline: 2px solid var(--theme-accent-text, hsl(5, 53%, 32%));
		outline-offset: 1px;
	}

	.planner-title {
		flex: 1 1 auto;
		min-width: 0;
		margin: 0;
		overflow: hidden;
		font-size: 0.9375rem;
		font-weight: 700;
		line-height: 1.2;
		color: var(--theme-text, hsl(0, 0%, 15%));
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.planner-actions {
		display: flex;
		flex: 0 0 auto;
		flex-wrap: wrap;
		gap: 0.5rem;
	}

	.planner-action {
		all: unset;
		box-sizing: border-box;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.375rem;
		flex: 0 0 auto;
		padding: 0.375rem 0.625rem;
		border: 1px solid var(--theme-accent-border, hsl(5, 53%, 62%));
		border-radius: 999px;
		background: var(--theme-accent-soft, hsl(5, 53%, 97%));
		color: var(--theme-accent-text, hsl(5, 53%, 30%));
		font-size: 0.8125rem;
		font-weight: 600;
		cursor: pointer;
	}

	.planner-action:hover:not(:disabled),
	.planner-action:focus-visible:not(:disabled) {
		background: var(--theme-accent-soft, hsl(5, 53%, 92%));
	}

	.planner-action:disabled {
		opacity: 0.55;
		cursor: not-allowed;
		border-color: var(--theme-border, hsl(0, 0%, 85%));
		background: var(--theme-surface, white);
		color: var(--theme-text-muted, hsl(0, 0%, 50%));
	}

	.planner-action:disabled :global(svg) {
		filter: grayscale(1);
	}

	.planner-action__short {
		display: none;
	}

	.apply-notice {
		flex: 0 0 auto;
		margin: 0.5rem 0.75rem 0;
		padding: 0.5rem 0.75rem;
		border: 1px solid var(--theme-amber-border, hsl(38, 70%, 85%));
		border-radius: 0.5rem;
		background: var(--theme-amber-soft, hsl(38, 92%, 95%));
		color: var(--theme-amber-text, hsl(32, 60%, 30%));
		font-size: 0.8125rem;
		font-weight: 600;
		line-height: 1.4;
		overflow-wrap: anywhere;
	}

	.apply-dialog-layer {
		position: fixed;
		inset: 0;
		z-index: 80;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 1rem;
	}

	.apply-dialog-layer--progress {
		pointer-events: auto;
		background: rgba(0, 0, 0, 0.55);
	}

	.apply-dialog-overlay {
		position: absolute;
		inset: 0;
		border: 0;
		padding: 0;
		margin: 0;
		background: rgba(0, 0, 0, 0.55);
		cursor: default;
	}

	.apply-dialog {
		position: relative;
		z-index: 1;
		width: min(440px, 100%);
		max-height: calc(100dvh - 2rem);
		overflow-y: auto;
		padding: 1.25rem;
		border: 1px solid var(--theme-border, hsl(0, 0%, 85%));
		border-radius: 0.75rem;
		background: var(--theme-surface, #fff);
		color: var(--theme-text, hsl(0, 0%, 15%));
		box-shadow: 0 12px 32px rgba(0, 0, 0, 0.35);
	}

	.apply-dialog__title {
		margin: 0 0 0.5rem;
		font-size: 1rem;
		font-weight: 700;
		color: var(--theme-accent-text, hsl(5, 53%, 32%));
	}

	.apply-dialog__message {
		margin: 0 0 1rem;
		color: var(--theme-text-2, hsl(0, 0%, 27%));
		font-size: 0.875rem;
		line-height: 1.5;
	}

	.apply-dialog__summary {
		margin: 0 0 1rem;
		padding: 0.5rem 0.625rem;
		border: 1px solid var(--theme-border, hsl(0, 0%, 85%));
		border-radius: 0.375rem;
		background: var(--theme-surface-2, hsl(0, 0%, 96%));
		color: var(--theme-text-2, hsl(0, 0%, 27%));
		font: 0.75rem/1.4 ui-monospace, SFMono-Regular, Menlo, monospace;
		overflow-wrap: anywhere;
	}

	.apply-dialog__actions {
		display: flex;
		flex-wrap: wrap;
		justify-content: flex-end;
		gap: 0.5rem;
	}

	.apply-dialog__button {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		box-sizing: border-box;
		padding: 0.45rem 0.9rem;
		border-radius: 0.375rem;
		font: inherit;
		font-size: 0.8125rem;
		font-weight: 600;
		text-decoration: none;
		cursor: pointer;
	}

	.apply-dialog__button--cancel {
		border: 1px solid var(--theme-border-strong, hsl(0, 0%, 70%));
		background: var(--theme-surface, #fff);
		color: var(--theme-text, hsl(0, 0%, 15%));
	}

	.apply-dialog__button--confirm {
		border: 1px solid #5c0c0e;
		background: #7b1113;
		color: #fff;
	}

	.apply-dialog__button--cancel:hover,
	.apply-dialog__button--confirm:hover {
		filter: brightness(0.96);
	}

	.apply-dialog__button:focus-visible {
		outline: 2px solid #bd8618;
		outline-offset: 2px;
	}

	.apply-progress {
		position: relative;
		z-index: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.5rem;
		width: min(420px, 100%);
		padding: 1.25rem;
		border: 1px solid var(--theme-border, hsl(0, 0%, 85%));
		border-radius: 0.75rem;
		background: var(--theme-surface, #fff);
		color: var(--theme-text, hsl(0, 0%, 15%));
		text-align: center;
		box-shadow: 0 12px 32px rgba(0, 0, 0, 0.35);
	}

	.apply-progress__spinner {
		width: 1.5rem;
		height: 1.5rem;
		border: 3px solid hsl(5, 40%, 88%);
		border-top-color: var(--theme-accent-text, hsl(5, 53%, 32%));
		border-radius: 999px;
		animation: apply-spin 0.8s linear infinite;
	}

	.apply-progress__title {
		margin: 0;
		font-size: 1rem;
		font-weight: 700;
		color: var(--theme-accent-text, hsl(5, 53%, 32%));
	}

	.apply-progress__message {
		margin: 0;
		font-size: 0.875rem;
		line-height: 1.5;
		color: var(--theme-text-2, hsl(0, 0%, 27%));
	}

	@keyframes apply-spin {
		to {
			transform: rotate(360deg);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.apply-progress__spinner {
			animation: none;
		}
	}

	.planner-notice {
		flex-shrink: 0;
		background: var(--theme-amber-soft, hsl(38, 92%, 95%));
		border-bottom: 1px solid var(--theme-amber-border, hsl(38, 70%, 85%));
	}

	.planner-disclaimer {
		display: flex;
		align-items: center;
		gap: 0.375rem;
		margin: 0;
		padding: 0.375rem 0.75rem;
		color: var(--theme-amber-text, hsl(32, 60%, 30%));
		font-size: 0.8125rem;
		font-weight: 600;
		line-height: 1.35;
		cursor: pointer;
		list-style: none;
	}

	.planner-disclaimer::-webkit-details-marker {
		display: none;
	}

	.planner-disclaimer::after {
		content: '';
		flex: 0 0 auto;
		width: 0.4rem;
		height: 0.4rem;
		margin-left: auto;
		border-right: 1.5px solid currentColor;
		border-bottom: 1.5px solid currentColor;
		transform: rotate(45deg) translateY(-0.1rem);
	}

	.planner-notice[open] .planner-disclaimer::after {
		transform: rotate(-135deg);
	}

	.planner-disclaimer__text {
		min-width: 0;
	}

	.planner-save-note {
		margin: 0;
		padding: 0 0.75rem 0.5rem;
		color: var(--theme-text, hsl(32, 30%, 30%));
		font-size: 0.8125rem;
		line-height: 1.35;
	}

	.planner-save-note strong {
		color: var(--theme-accent-text, hsl(5, 53%, 32%));
	}

	.planner-tabs {
		display: flex;
		flex-shrink: 0;
		gap: 0.125rem;
		padding-top: 0.25rem;
		border-bottom: 1px solid var(--theme-border, hsl(0, 0%, 86%));
		background: var(--theme-surface-2, hsl(0, 0%, 94%));
		overflow-x: auto;
	}

	/* Prefer a fixed tab width; flex-shrink compresses when the row is tight. */
	.planner-tab-item {
		display: flex;
		align-items: stretch;
		flex: 0 1 13rem;
		width: 13rem;
		min-width: 7.5rem;
		max-width: 13rem;
		border: 1px solid transparent;
		border-bottom: none;
		border-radius: 0.5rem 0.5rem 0 0;
		background: transparent;
		color: var(--theme-text-2, hsl(0, 0%, 35%));
	}

	.planner-tab-item:hover {
		background: var(--theme-surface, hsl(0, 0%, 98%));
		color: var(--theme-accent-text, hsl(5, 53%, 28%));
	}

	.planner-tab-item--active {
		position: relative;
		z-index: 1;
		margin-bottom: -1px;
		border-color: var(--theme-border, hsl(0, 0%, 86%));
		background: var(
			--map-chrome-surface,
			var(--theme-surface-translucent, rgba(255, 255, 255, 0.98))
		);
		color: var(--theme-accent-text, hsl(5, 53%, 28%));
	}

	.planner-tab-item--active:hover {
		background: var(
			--map-chrome-surface,
			var(--theme-surface-translucent, rgba(255, 255, 255, 0.98))
		);
		color: var(--theme-accent-text, hsl(5, 53%, 28%));
	}

	.planner-tab {
		all: unset;
		box-sizing: border-box;
		display: flex;
		flex: 1 1 auto;
		align-items: center;
		min-width: 0;
		padding: 0.5rem 0.25rem 0.5rem 0.75rem;
		text-align: left;
		font-size: 0.8125rem;
		font-weight: 600;
		color: inherit;
		cursor: pointer;
	}

	.planner-tab:focus-visible {
		outline: 2px solid var(--theme-accent-text, hsl(5, 53%, 32%));
		outline-offset: -2px;
	}

	.planner-tab__name {
		display: block;
		flex: 1 1 auto;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.planner-tab__actions {
		display: flex;
		flex: 0 0 auto;
		align-items: center;
		align-self: center;
		gap: 0.05rem;
		padding-inline-end: 0.25rem;
	}

	.planner-tab__action {
		all: unset;
		box-sizing: border-box;
		display: flex;
		align-items: center;
		justify-content: center;
		width: 1.25rem;
		height: 1.25rem;
		border-radius: 999px;
		color: inherit;
		cursor: pointer;
	}

	.planner-tab__action:hover,
	.planner-tab__action:focus-visible {
		background: var(--theme-accent-soft, hsl(5, 30%, 90%));
		color: var(--theme-accent-text, hsl(5, 53%, 28%));
	}

	.planner-tab__action--danger:hover,
	.planner-tab__action--danger:focus-visible {
		background: var(--theme-accent-soft, hsl(0, 60%, 92%));
		color: var(--theme-accent-text, hsl(0, 60%, 32%));
	}

	.planner-tab__action:focus-visible {
		outline: 2px solid var(--theme-accent-text, hsl(5, 53%, 32%));
		outline-offset: 1px;
	}

	.planner-tab--rename {
		flex: 1 1 auto;
		min-width: 0;
		width: 100%;
		margin: 0;
		padding: 0.5rem 0.75rem;
		border: none;
		border-radius: 0.5rem 0.5rem 0 0;
		background: var(--theme-surface, white);
		color: var(--theme-text, hsl(0, 0%, 15%));
		font: inherit;
		font-size: 0.8125rem;
		font-weight: 600;
		text-align: left;
		box-shadow: inset 0 0 0 1px hsl(5, 53%, 50%);
	}

	.planner-tab-item:has(.planner-tab--rename) {
		border-color: var(--theme-accent-text, hsl(5, 53%, 50%));
		background: var(--theme-surface, white);
	}

	.planner-tab__tool {
		all: unset;
		box-sizing: border-box;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 0.25rem;
		border: 1px solid transparent;
		border-radius: 1rem;
		cursor: pointer;
		font: inherit;
		color: inherit;
	}

	.planner-tab__tool:hover:not(:disabled),
	.planner-tab__tool:focus-visible {
		border-color: var(--theme-accent-border, hsl(5, 53%, 55%));
		background: var(--theme-accent-soft, hsl(5, 53%, 97%));
	}

	.planner-tab__tool:disabled {
		opacity: 0.4;
		cursor: not-allowed;
	}

	.planner-tab__tool:focus-visible {
		outline: 2px solid var(--theme-accent-text, hsl(5, 53%, 32%));
		outline-offset: 1px;
	}

	.planner-tab__tools {
		display: flex;
		flex: 0 0 auto;
		align-self: stretch;
		align-items: center;
		font-size: 0.8125rem;
		gap: 0.5rem;
		padding-left: 0.5rem;
	}

	.planner-top-tools {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
		padding: 0.5rem 0.75rem;
	}

	.planner-history {
		display: flex;
		flex: 0 0 auto;
		align-items: center;
		gap: 0.5rem;
		margin-left: auto;
	}

	.planner-history-btn {
		all: unset;
		box-sizing: border-box;
		padding: 0.375rem 0.625rem;
		border: 1px solid var(--theme-border, hsl(0, 0%, 84%));
		border-radius: 0.375rem;
		background: var(--theme-surface, #fff);
		color: var(--theme-text-2, hsl(0, 0%, 27%));
		font: inherit;
		font-size: 0.75rem;
		font-weight: 650;
		line-height: 1.2;
		white-space: nowrap;
		cursor: pointer;
	}

	.planner-history-btn:hover:not(:disabled) {
		border-color: var(--theme-border-strong, hsl(0, 0%, 66%));
		background: var(--theme-surface-2, hsl(0, 0%, 96%));
	}

	.planner-history-btn:disabled {
		opacity: 0.45;
		cursor: not-allowed;
	}

	.planner-history-btn:focus-visible {
		outline: 2px solid var(--theme-accent-text, hsl(5, 53%, 32%));
		outline-offset: 2px;
	}

	.planner-conflict-badge {
		margin-left: auto;
		flex: 0 0 auto;
		align-self: center;
		margin-inline-end: 0.25rem;
		padding: 0.25rem 0.625rem;
		border-radius: 999px;
		background: var(--theme-accent-soft, hsl(0, 85%, 95%));
		color: var(--theme-accent-text, hsl(0, 85%, 35%));
		font-size: 0.8125rem;
		font-weight: 700;
	}

	.planner-conflict-badge--clear {
		background: var(--theme-green-soft, hsl(140, 60%, 94%));
		color: var(--theme-green-text, hsl(140, 60%, 25%));
	}

	.planner-body {
		flex: 1 1 auto;
		min-height: 0;
		min-width: 0;
		overflow-y: auto;
		overscroll-behavior: contain;
		padding: 0.625rem 0.625rem calc(0.75rem + env(safe-area-inset-bottom, 0px));
		display: grid;
		grid-template-columns: 17rem auto 18rem;
		gap: 0.75rem;
		align-content: start;
		-webkit-overflow-scrolling: touch;
	}

	.planner-body--no-side {
		grid-template-columns: 17rem minmax(auto, 80rem);
	}

	@media (max-width: 48rem) {
		.planner-body,
		.planner-body--no-side {
			grid-template-columns: minmax(0, 1fr);
		}
	}

	.planner-side {
		min-width: 0;
	}

	.planner-side__heading {
		margin: 0.75rem 0 0.375rem;
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--theme-text, hsl(0, 0%, 25%));
	}

	.planner-side__heading:first-child {
		margin-top: 0;
	}

	.planner-conflicts {
		list-style: none;
		margin: 0 0 0.5rem;
		padding: 0.5rem 0.625rem;
		border-radius: 0.5rem;
		background: var(--theme-accent-soft, hsl(0, 85%, 97%));
		color: var(--theme-accent-text, hsl(0, 70%, 32%));
		font-size: 0.8125rem;
		line-height: 1.4;
	}

	.planner-side__hint {
		margin: 0 0 0.5rem;
		font-size: 0.8125rem;
		line-height: 1.45;
		color: var(--theme-text-2, hsl(0, 0%, 38%));
	}

	.planner-offerings {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 0.375rem;
	}

	.planner-offering {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
		padding: 0.5rem 0.625rem;
		border: 1px solid var(--theme-border, hsl(0, 0%, 90%));
		border-radius: 0.5rem;
		background: var(--theme-surface, white);
	}

	.planner-offering--group {
		flex-direction: column;
		align-items: stretch;
		gap: 0.375rem;
	}

	.planner-offering__head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
	}

	/* Rail visually links a course's lecture + its lab/recit as one unit. */
	.planner-offering__parts {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 0.125rem;
		border-left: 2px solid var(--theme-accent-border, hsl(5, 40%, 82%));
	}

	.planner-offering__part {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		padding: 0.25rem 0 0.25rem 0.5rem;
		font-size: 0.8125rem;
	}

	.planner-offering__part-head {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0 0.5rem;
	}

	.planner-offering__part-time {
		color: var(--theme-text-2, hsl(0, 0%, 40%));
	}

	.planner-offering__part-note {
		box-sizing: border-box;
		width: 100%;
		background: transparent;
		border: none;
		border-bottom: 1px dashed var(--theme-border, hsl(0, 0%, 75%));
		font-size: 0.8125rem;
		color: var(--theme-text, hsl(0, 0%, 25%));
		padding: 0.25rem 0;
		margin: 0;
		font-family: inherit;
	}

	.planner-offering__part-note::placeholder {
		color: var(--theme-text-muted, hsl(0, 0%, 65%));
		font-style: italic;
	}

	.planner-offering__part-note:focus {
		outline: none;
		border-bottom: 1px solid var(--theme-accent-text, hsl(5, 53%, 42%));
		color: var(--theme-text, hsl(0, 0%, 15%));
	}

	.planner-offering__part-type {
		min-width: 2.4rem;
		font-weight: 700;
		color: var(--theme-accent-text, hsl(5, 53%, 32%));
	}

	.planner-offering__part-section {
		color: var(--theme-text, hsl(0, 0%, 30%));
	}

	.planner-offering__main {
		min-width: 0;
		display: flex;
		flex-direction: column;
	}

	.planner-offering__course {
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--theme-text, hsl(0, 0%, 15%));
	}

	.planner-offering__title {
		font-size: 0.8125rem;
		color: var(--theme-text-2, hsl(0, 0%, 40%));
		line-height: 1.3;
		/* Show the full course title (its description) - wrap instead of truncate. */
		overflow-wrap: anywhere;
	}

	.planner-offering__remove {
		all: unset;
		box-sizing: border-box;
		flex-shrink: 0;
		padding: 0.25rem 0.5rem;
		border-radius: 999px;
		font-size: 0.75rem;
		font-weight: 600;
		color: var(--theme-accent-text, hsl(0, 60%, 40%));
		cursor: pointer;
	}

	.planner-offering__remove:hover,
	.planner-offering__remove:focus-visible {
		background: var(--theme-accent-soft, hsl(0, 60%, 96%));
	}

	.planner-plain-list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		font-size: 0.875rem;
		color: var(--theme-text-2, hsl(0, 0%, 35%));
	}

	.planner-plain-list--stale {
		color: var(--theme-accent-text, hsl(0, 60%, 40%));
	}

	.planner-finals-note {
		margin: 0.375rem 0 0;
		font-size: 0.75rem;
		color: var(--theme-text-muted, hsl(0, 0%, 50%));
	}

	@media (min-width: 48.0625rem) and (max-width: 64rem) {
		.planner-body,
		.planner-body--no-side {
			grid-template-columns: 15rem minmax(0, 1fr);
		}

		.planner-side {
			grid-column: 1 / -1;
		}
	}

	@media (max-height: 30rem), (max-width: 640px) {
		.planner-screen {
			overflow-y: auto;
			overscroll-behavior: contain;
		}

		.planner-body {
			flex: 0 0 auto;
			overflow-y: visible;
		}
	}

	/* --- Mobile (phones): designed as its own screen, not the desktop clipped.
     One compact header row (icon-only actions), slim tabs, no hint prose -
     the schedule gets the viewport. --- */
	@media (max-width: 640px) {
		.planner-header {
			flex-wrap: wrap;
			gap: 0.25rem 0.375rem;
			padding-left: 0.375rem;
			padding-right: 0.5rem;
		}

		.planner-actions {
			flex: 1 0 100%;
			gap: 0.375rem;
			padding: 0 0.125rem 0.125rem;
		}

		/* Icon-only chevron; "Class Planner" beside it already says where you are. */
		.planner-back {
			min-height: 2.5rem;
			padding: 0.25rem;
		}

		.planner-back span {
			display: none;
		}

		.planner-title {
			flex: 0 0 auto;
			font-size: 1rem;
		}

		.planner-header :global(.term-filter-chip) {
			flex: 1 1 0;
			min-width: 0;
			max-width: max-content;
			margin-left: auto;
		}

		.planner-action {
			flex: 1 1 0;
			min-width: 0;
			min-height: 2.25rem;
			padding: 0.25rem 0.5rem;
			font-size: 0.875rem;
		}

		.planner-action__label {
			display: none;
		}

		.planner-action__short {
			display: inline;
		}

		.planner-disclaimer {
			min-height: 2rem;
			padding: 0.25rem 0.625rem;
			font-size: 0.8125rem;
		}

		.planner-notice:not([open]) .planner-disclaimer__text {
			overflow: hidden;
			text-overflow: ellipsis;
			white-space: nowrap;
		}

		.planner-save-note {
			padding: 0 0.625rem 0.5rem;
			font-size: 0.8125rem;
		}

		.planner-tabs {
			min-height: 2.75rem;
		}

		.planner-tab__action,
		.planner-tab__tool {
			width: 2.5rem;
			height: 2.75rem;
		}

		.planner-tab-item:not(.planner-tab-item--active) .planner-tab__actions {
			display: none;
		}

		.planner-tab-item--active {
			flex: 0 0 auto;
			width: auto;
			max-width: none;
		}

		.planner-tab-item--active .planner-tab__name {
			min-width: 4rem;
			max-width: 9.5rem;
		}

		.planner-back {
			min-width: 2.75rem;
			min-height: 2.75rem;
			justify-content: center;
		}

		.planner-conflict-badge {
			padding: 0.375rem 0.625rem;
			font-size: 0.8125rem;
		}

		.planner-body {
			gap: 0.75rem;
			padding: 0.625rem 0.625rem calc(1rem + env(safe-area-inset-bottom, 0px));
		}

		.planner-side__heading {
			font-size: 0.9375rem;
		}

		.planner-offering {
			padding: 0.75rem;
		}

		.planner-offering__course {
			font-size: 0.9375rem;
		}

		.planner-offering__title,
		.planner-offering__part {
			font-size: 0.875rem;
		}

		.planner-offering__remove {
			display: inline-flex;
			align-items: center;
			justify-content: center;
			min-height: 2.25rem;
			padding: 0.375rem 0.75rem;
			border: 1px solid var(--theme-accent-border, hsl(0, 60%, 80%));
			font-size: 0.875rem;
		}

		.planner-plain-list {
			gap: 0.375rem;
			font-size: 0.9375rem;
		}

		.planner-conflicts {
			font-size: 0.875rem;
		}

		.planner-offering__part-note {
			min-height: 2.25rem;
			font-size: 0.9375rem;
		}

		.planner-finals-note {
			font-size: 0.875rem;
		}
	}
</style>
