<script lang="ts">
  import ChevronLeft from "@lucide/svelte/icons/chevron-left";
  import GraduationCap from "@lucide/svelte/icons/graduation-cap";
  import Share2 from "@lucide/svelte/icons/share-2";
  import ImageDown from "@lucide/svelte/icons/image-down";
  import Pencil from "@lucide/svelte/icons/pencil";
  import Copy from "@lucide/svelte/icons/copy";
  import Plus from "@lucide/svelte/icons/plus";
  import Send from "@lucide/svelte/icons/send";
  import Trash2 from "@lucide/svelte/icons/trash-2";
  import Users from "@lucide/svelte/icons/users";
  import { fly } from "svelte/transition";
  import { trapFocus } from "@lib/focus-trap";
  import { fullScreenDismiss, fullScreenReveal } from "@lib/motion";
  import {
    adminAuthStore,
    friendsStore,
    plannerStore,
    queryStore,
    sidebarStore,
    termStore,
    toastStore,
  } from "@lib/store.svelte";
  import { fetchAllClasses } from "@lib/classes-api";
  import { getRoomCanonicalPath } from "@lib/entity-urls";
  import { withTermQuery } from "@lib/term-url";
  import {
    COURSE_CHANGE_DISCLAIMER,
    isNoRoomNeededClassType,
    ROOM_SCHEDULE_SCOPE_NOTE,
  } from "@lib/amis/room-scheduled-types";
  import { changeOfMatriculationLabel } from "@lib/term-calendar";
  import { fetchFinalExams, FINALS_SCOPE_NOTE } from "@lib/final-exams";
  import { isUnscheduled } from "@lib/planner/conflicts";
  import {
    formatMinutesRange,
    formatScheduleShort,
    formatSectionType,
  } from "@lib/planner/format";
  import { buildPlanIcs } from "@lib/planner/ics";
  import {
    buildApplyPayload,
    requestApplyToAmis,
    validateApplySections,
  } from "@lib/planner/apply-to-amis";
  import { renderPlanToPng } from "@lib/planner/plan-image";
  import {
    encodeSharePlan,
    gradesimTakePayload,
    gradesimTakeUrl,
  } from "@lib/planner/share-codec";
  import { GRADESIM_URL } from "@constants/community-links";
  import FinalExamsList from "@ui/room/FinalExamsList.svelte";
  import TermSelector from "@ui/TermSelector.svelte";
  import GoogleCalendarIcon from "@ui/icons/GoogleCalendarIcon.svelte";
  import PlannerCourseSearch from "./PlannerCourseSearch.svelte";
  import PlannerFindSchedule from "./PlannerFindSchedule.svelte";
  import PlannerGrid from "./PlannerGrid.svelte";
  import type { ClassOfferingGroup } from "@lib/class-offering-groups";
  import AmisInstructor from "./AmisInstructor.svelte";
  import type { ClassMapValue, FinalExamRow } from "@lib/types";
  import { tick } from "svelte";
  import { MediaQuery } from "svelte/reactivity";

  const reducedMotion = new MediaQuery("(prefers-reduced-motion: reduce)");
  let {
    embedded = false,
    externalProgram = "",
    onOpenGradeSim,
  } = $props<{
    embedded?: boolean;
    externalProgram?: string;
    onOpenGradeSim?: (payload: { term: number; codes: string[] }) => void;
  }>();

  let screenEl = $state<HTMLDivElement | null>(null);
  let finals = $state<FinalExamRow[]>([]);
  let courseRows = $state<ClassMapValue[]>([]);
  let resolvedAlternativeCourses = $state<string[]>([]);
  let lastRefreshKey = $state<string | null>(null);
  // Monotonic id so an out-of-order fetch (older, fewer courses) can't overwrite
  // a newer one and wrongly flag just-added sections as "no longer offered".
  let refreshSeq = 0;

  const plan = $derived(plannerStore.activePlan);
  const offerings = $derived.by(() => {
    const seen = new Map<
      string,
      { courseCode: string; section: string; titles: string[] }
    >();
    for (const s of plan?.sections ?? []) {
      const key = `${s.courseCode}::${s.section}`;
      if (!seen.has(key)) {
        seen.set(key, {
          courseCode: s.courseCode,
          section: s.section,
          titles: [],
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
        sections: (typeof plan)["sections"];
      }
    >();
    for (const s of plan?.sections ?? []) {
      if (s.stale) continue;
      const titleKey = (s.courseTitle ?? "")
        .trim()
        .replace(/\s+/g, " ")
        .toLowerCase();
      const key = `${s.courseCode}::${titleKey}`;
      let g = byCourse.get(key);
      if (!g) {
        g = {
          key,
          courseCode: s.courseCode,
          title: s.courseTitle ?? null,
          sections: [],
        };
        byCourse.set(key, g);
      }
      if (!g.title && s.courseTitle) g.title = s.courseTitle;
      g.sections.push(s);
    }
    for (const g of byCourse.values()) {
      g.sections.sort(
        (a, b) => (a.type === "LEC" ? 0 : 1) - (b.type === "LEC" ? 0 : 1),
      );
    }
    return [...byCourse.values()];
  });

  // One line per clashing pair of sections (WF overlap = one entry, not two),
  // so the side panel says what clashes and when, not just a count.
  const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const conflictPairs = $derived.by(() => {
    const byPair = new Map<
      string,
      { label: string; days: string[]; range: string }
    >();
    for (const { a, b } of plannerStore.conflicts) {
      const key = `${a.courseCode} ${a.section}|${b.courseCode} ${b.section}`;
      let pair = byPair.get(key);
      if (!pair) {
        pair = {
          label: `${a.courseCode} ${a.section} overlaps ${b.courseCode} ${b.section}`,
          days: [],
          range: formatMinutesRange(
            Math.max(a.startMin, b.startMin),
            Math.min(a.endMin, b.endMin),
          ),
        };
        byPair.set(key, pair);
      }
      const day = DAY_NAMES[a.dayIndex] ?? "";
      if (!pair.days.includes(day)) pair.days.push(day);
    }
    return [...byPair.values()];
  });

  const unscheduled = $derived(
    (plan?.sections ?? []).filter(
      (s) => !s.stale && isUnscheduled(s) && !isNoRoomNeededClassType(s.type),
    ),
  );
  // Thesis, special problem and similar sections have no slot or room by design.
  const noRoomNeeded = $derived(
    (plan?.sections ?? []).filter(
      (s) => !s.stale && isUnscheduled(s) && isNoRoomNeededClassType(s.type),
    ),
  );
  const staleSections = $derived((plan?.sections ?? []).filter((s) => s.stale));
  const planFinals = $derived.by(() => {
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
        (!exam.section ||
          sectionsByCourse.get(exam.courseCode)?.has(exam.section)),
    );
  });

  function swapSection(
    courseCode: string,
    toSections: ClassMapValue[],
    fromSection?: string,
  ) {
    if (fromSection) {
      const swapped = plannerStore.swapCourseSection(
        courseCode,
        fromSection,
        toSections,
      );
      if (!swapped) toastStore.show("You can add at most 2 HK subjects per plan.", "info");
      return;
    }
    plannerStore.replaceCourse(courseCode, toSections);
  }

  function useSchedule(groups: ClassOfferingGroup[]) {
    for (const g of groups) swapSection(g.courseCode, g.sections);
    toastStore.show("Schedule applied", "success");
  }

  // The store's open/close was removed (babff7b) - the screen now mounts only
  // while the sidebar's planner panel is active, so closing = back to the map.
  function close() {
    if (embedded) {
      if (window.parent !== window) window.parent.postMessage({ type: "ROOM_TBA_PLANNER_CLOSE" }, "https://amis.uplb.edu.ph");
      else window.location.assign("/planner");
      return;
    }
    sidebarStore.changeOpened("map");
  }

  function undoPlannerChange() {
    if (plannerStore.undo()) {
      toastStore.show("Undid the last change", "info");
    }
  }

  function redoPlannerChange() {
    if (plannerStore.redo()) {
      toastStore.show("Redid the last change", "info");
    }
  }

  function isTypingTarget(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;
    const tag = target.tagName.toUpperCase();
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
    if (target.isContentEditable) return true;
    return Boolean(
      target.closest(
        'input,textarea,select,[contenteditable=""],[contenteditable="true"]',
      ),
    );
  }

  function onHistoryKeydown(event: KeyboardEvent) {
    if (event.defaultPrevented || event.altKey) return;
    if (!(event.ctrlKey || event.metaKey)) return;
    if (isTypingTarget(event.target)) return;
    const key = event.key.toLowerCase();
    if (key === "z" && !event.shiftKey) {
      if (!plannerStore.canUndo || !plannerStore.undo()) return;
      event.preventDefault();
      toastStore.show("Undid the last change", "info");
    } else if (key === "y" || (key === "z" && event.shiftKey)) {
      if (!plannerStore.canRedo || !plannerStore.redo()) return;
      event.preventDefault();
      toastStore.show("Redid the last change", "info");
    }
  }

  function openFriends() {
    const groups = friendsStore.memberships.filter(
      (m) => m.termId === termStore.activeTermId,
    );
    friendsStore.open(groups.length === 1 ? (groups[0]?.code ?? null) : null);
  }

  function openRoom(roomCode: string) {
    if (!roomCode) return;
    if (embedded) {
      const room = courseRows.find(row => row.roomCode === roomCode && row.roomId);
      const path = room?.roomId
        ? getRoomCanonicalPath({ id: room.roomId, code: roomCode })
        : `/?q=${encodeURIComponent(roomCode)}`;
      window.open(withTermQuery(path, termStore.activeTermId), "_blank", "noopener,noreferrer");
      return;
    }
    queryStore.updateQuery({
      type: "result",
      category: "room",
      value: roomCode,
    });
    queryStore.inputValue = roomCode;
    close();
  }

  async function copyShareLink() {
    if (!plan || !hasSchedule) return;
    const url = `${location.origin}/?plan=${encodeSharePlan(plan)}`;
    try {
      await navigator.clipboard.writeText(url);
      toastStore.show("Share link copied", "success");
    } catch {
      toastStore.show("Couldn't copy the link", "error");
    }
  }

  function downloadIcs() {
    if (!plan || !hasSchedule) return;
    const term = termStore.activeTerm;
    const ics = buildPlanIcs(
      plan,
      term ? { startsOn: term.startsOn, endsOn: term.endsOn } : null,
      {
        finals: planFinals,
        roomIds: Object.fromEntries(
          [...courseRows, ...finals].flatMap((row) =>
            row.roomCode && row.roomId ? [[row.roomCode, row.roomId]] : [],
          ),
        ),
      },
    );
    const blob = new Blob([ics], { type: "text/calendar" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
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
        termLabel: termStore.activeTerm?.label ?? null,
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${planFileSlug(plan.label)}-${plan.termId}.png`;
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      toastStore.show("Couldn't create the image", "error");
    } finally {
      exportingImage = false;
    }
  }

  function planFileSlug(label: string): string {
    return (
      label
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "") || "plan"
    );
  }

  const gradesimUrl = $derived(plan ? gradesimTakeUrl(plan) : null);

  // Share / calendar / image only make sense once something is scheduled; the
  // buttons stay visible but disabled before then so the affordance is known.
  const hasSchedule = $derived(
    (plan?.sections ?? []).some((s) => !s.stale && !isUnscheduled(s)),
  );
  const applyableSections = $derived(
    (plan?.sections ?? []).filter((s) => !s.stale),
  );

  // --- Apply to AMIS -------------------------------------------------------
  type ApplyDialog = {
    kind: "confirm" | "warning";
    title: string;
    message: string;
  };

  let applyDialog = $state<ApplyDialog | null>(null);
  let applyCancelButton = $state<HTMLButtonElement | null>(null);

  function openApplyToAmis() {
    if (!plan) return;
    const validation = validateApplySections(applyableSections);
    if (!validation.ok) {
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
        "Continuing will remove your current AMIS schedule/bookmarked courses and replace it with the applied planner schedule. Do you want to continue?",
    };
  }

  function closeApplyDialog() {
    applyDialog = null;
  }

  function confirmApplyToAmis() {
    if (!plan) {
      closeApplyDialog();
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
      return;
    }
    requestApplyToAmis(payload);
    applyDialog = null;
    toastStore.show("Applying schedule to AMIS…", "info");
  }

  $effect(() => {
    if (!applyDialog || !applyCancelButton) return;
    applyCancelButton.focus();
  });

  // --- Rename -------------------------------------------------------------
  let renaming = $state(false);
  let renameDraft = $state("");

  // Delete sits beside Duplicate and cannot be undone; ask first when the
  // plan holds classes. An empty plan just goes.
  function deletePlan(tabPlan: { id: string; label: string; sections: unknown[] }) {
    const count = tabPlan.sections.length;
    if (
      count > 0 &&
      !window.confirm(
        `Delete ${tabPlan.label}? Its ${count} ${count === 1 ? "class" : "classes"} will be removed from this device.`,
      )
    ) {
      return;
    }
    plannerStore.deletePlan(tabPlan.id);
  }

  // Escape used to close the whole planner from any field (the focus trap
  // listens in the capture phase, before inputs see the key). In a field it
  // now cancels the rename, clears the search, or just leaves the field.
  function onEscape() {
    if (applyDialog) {
      closeApplyDialog();
      return;
    }
    const el = document.activeElement;
    if (el instanceof HTMLInputElement && screenEl?.contains(el)) {
      if (renaming) {
        renaming = false;
      } else if (el.type === "search" && el.value) {
        el.value = "";
        el.dispatchEvent(new Event("input", { bubbles: true }));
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
      // Plan-switch effect clears renaming; wait a tick before enabling it.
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
    if (event.key === "Enter") commitRename();
    else if (event.key === "Escape") renaming = false;
  }

  // Focus + select the rename field the moment it appears.
  function autofocus(node: HTMLInputElement) {
    node.focus();
  }

  // Switching plans cancels an in-progress rename, and a new or duplicated
  // plan's tab scrolls into view instead of landing past the strip's edge.
  $effect(() => {
    void plan?.id;
    renaming = false;
    tick().then(() =>
      screenEl
        ?.querySelector(".planner-tab-item--active")
        ?.scrollIntoView?.({ block: "nearest", inline: "nearest" }),
    );
  });

  // Never leave the active term with zero plans — empty chrome is unusable.
  $effect(() => {
    void plannerStore.activeTermId;
    void plannerStore.plansForTerm.length;
    plannerStore.ensurePlanForActiveTerm();
  });

  $effect(() => {
    if (!screenEl) return;
    return trapFocus(screenEl, { onEscape });
  });

  // Re-resolve natural keys and load finals once per plan per open (#planner).
  // No `open` gate: the component only exists while the planner panel is open.
  $effect(() => {
    if (!plan || plan.sections.length === 0) return;
    // Key on the course set too: adding a course to the plan must refetch its
    // sections, otherwise dragging a newly added block has no alternatives to
    // drop onto (drag "doesn't work" for just-added courses).
    const courseCodes = [
      ...new Set(plan.sections.map((s) => s.courseCode)),
    ].sort();
    const refreshKey = `${plan.id}::${plan.termId}::${courseCodes.join(",")}`;
    if (refreshKey === lastRefreshKey) return;
    lastRefreshKey = refreshKey;
    courseRows = [];
    resolvedAlternativeCourses = [];

    const seq = ++refreshSeq;
    Promise.all(
      courseCodes.map((code) =>
        // fetchAllClasses (not a single 100-cap page) so a big course like
        // HK 12 (147 sections) surfaces every drag alternative, not just 100.
        fetchAllClasses({
          termId: plan.termId,
          courseCodePrefix: code,
        }).then(
          (page) => ({ code, rows: page.rows, ok: true }),
          () => ({ code, rows: [] as ClassMapValue[], ok: false }),
        ),
      ),
    ).then((results) => {
      if (seq !== refreshSeq) return; // superseded by a newer refresh
      const okResults = results.filter((r) => r.ok);
      const normalizeCode = (c: string | null | undefined) =>
        (c ?? "").trim().toUpperCase().replace(/\s+/g, " ");
      const seenIds = new Set<number>();
      const seenKeys = new Set<string>();
      const rows: ClassMapValue[] = [];
      for (const r of okResults) {
        const expected = normalizeCode(r.code);
        for (const row of r.rows) {
          if (normalizeCode(row.courseCode) !== expected) continue;
          if (row.id != null && seenIds.has(row.id)) continue;
          const key = `${row.termId ?? ""}::${normalizeCode(row.courseCode)}::${(row.section ?? "").trim().toUpperCase()}::${(row.type ?? "").trim().toUpperCase()}::${(row.schedule ?? []).join("|")}::${row.roomCode ?? ""}`;
          if (seenKeys.has(key)) continue;
          if (row.id != null) seenIds.add(row.id);
          seenKeys.add(key);
          rows.push(row);
        }
      }
      const fetchedCourses = new Set(okResults.map((r) => r.code));
      courseRows = rows;
      // A failed lookup is resolved too: the grid should say that no alternate
      // section is available, rather than leaving a permanent loading state.
      resolvedAlternativeCourses = results.map((r) => r.code);
      if (fetchedCourses.size > 0) {
        plannerStore.refreshActivePlan(rows, fetchedCourses);
      }
    });

    Promise.all(
      courseCodes.map((code) =>
        fetchFinalExams({ courseCode: code, termId: plan.termId }).catch(
          () => [],
        ),
      ),
    ).then((results) => {
      finals = results.flat();
    });
  });
</script>

<svelte:window onkeydown={onHistoryKeydown} />

<div
  bind:this={screenEl}
  class="planner-screen"
  role="dialog"
  aria-modal="true"
  aria-labelledby="planner-screen-title"
  in:fly={fullScreenReveal(reducedMotion.current)}
>
  <header class="planner-header">
    <button
      type="button"
      class="planner-back"
      onclick={close}
      aria-label={embedded ? "Close planner" : "Back to map"}
      title={embedded ? "Close planner" : "Back to map"}
    >
      <ChevronLeft size={18} aria-hidden="true" />
      <span>{embedded ? "Close planner" : "Back to map"}</span>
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
          title={hasSchedule
            ? "Copy a link that reopens this plan"
            : "Add a scheduled class first"}
        >
          <Share2 size={15} aria-hidden="true" />
          <span>Share</span>
        </button>
        {#if !embedded}
          <button
            type="button"
            class="planner-action"
            onclick={openFriends}
            title="Plan schedules with friends"
          >
            <Users size={15} aria-hidden="true" />
            <span>Friends</span>
          </button>
        {/if}
        <button
          type="button"
          class="planner-action"
          onclick={downloadIcs}
          disabled={!hasSchedule}
          aria-label="Add to Google Calendar"
          title={hasSchedule
            ? "Downloads an .ics file you can import into Google Calendar, Apple Calendar, or Outlook"
            : "Add a scheduled class first"}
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
          title={hasSchedule
            ? "Download the timetable as an image"
            : "Add a scheduled class first"}
        >
          <ImageDown size={15} aria-hidden="true" />
          <span class="planner-action__label">
            {exportingImage ? "Saving…" : "Save image"}
          </span>
          <span class="planner-action__short">
            {exportingImage ? "Saving…" : "Image"}
          </span>
        </button>
        <a
          class="planner-action"
          href={gradesimUrl ?? GRADESIM_URL}
          target="_blank"
          rel="noopener"
          title={gradesimUrl
            ? "Add these courses to this term in your GradeSim plan"
            : "Open Elbi GradeSim to plan grades and compute GWA"}
          onclick={(event) => {
            if (!embedded || !onOpenGradeSim || !plan) return;
            const payload = gradesimTakePayload(plan);
            if (!payload) return;
            event.preventDefault();
            onOpenGradeSim(payload);
          }}
        >
          <GraduationCap size={15} aria-hidden="true" />
          <span class="planner-action__label">
            {gradesimUrl ? "Open in GradeSim" : "GradeSim"}
          </span>
          <span class="planner-action__short">GradeSim</span>
        </a>
        <button
          type="button"
          class="planner-action planner-action--apply"
          data-gradesim-apply-native="true"
          onclick={openApplyToAmis}
          disabled={applyableSections.length === 0}
          aria-label="Apply to AMIS"
          title={applyableSections.length > 0
            ? "Replace your AMIS schedule with this plan"
            : "Add a scheduled class first"}
        >
          <Send size={15} aria-hidden="true" />
          <span class="planner-action__label">Apply to AMIS</span>
          <span class="planner-action__short">Apply</span>
        </button>
      </div>
    {/if}
  </header>

  <!-- One compact line (the disclaimer) instead of a banner plus a
       three-line save note; tap to read how plans are saved. -->
  <details class="planner-notice">
    <summary class="planner-disclaimer">
      <span class="planner-disclaimer__text">
        {COURSE_CHANGE_DISCLAIMER}{changeOfMatriculationLabel(
          termStore.activeTermId,
        )
          ? ` (${changeOfMatriculationLabel(termStore.activeTermId)})`
          : ""}
      </span>
    </summary>
    <p class="planner-save-note" role="note">
      {#if adminAuthStore.isLoggedIn}
        Plans and professor notes save automatically on this device and sync to
        your account.
      {:else}
        Plans save automatically on this device. Sign in to keep your plans
        across devices. Use <strong>Share</strong> to copy a link you can reopen
        anywhere or send to someone.
      {/if}
    </p>
    <!-- Lived in Settings once; it explains the Planner's own sections, and
         why some never get a map stop, so it belongs here. -->
    <p class="planner-save-note" role="note">
      <strong>Why a class may be missing from your day's stops.</strong>
      {ROOM_SCHEDULE_SCOPE_NOTE}
    </p>
  </details>

  <div class="planner-top-tools">
    <div class="planner-extension" data-amis-connect data-term={plan?.termId ?? termStore.activeTermId}>
      <a href={GRADESIM_URL} target="_blank" rel="noopener">Install GradeSim to see professors from your AMIS session.</a>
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
    </div>
  </div>

  <div class="planner-tabs" role="tablist" aria-label="Plans">
    {#each plannerStore.plansForTerm as tabPlan (tabPlan.id)}
      <div
        class="planner-tab-item"
        class:planner-tab-item--active={tabPlan.id === plan?.id}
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

  <div
    class="planner-body"
    class:planner-body--no-side={!plan || plan.sections.length === 0}
  >
    <PlannerCourseSearch {externalProgram} />

    <PlannerGrid
      sections={plan?.sections ?? []}
      conflicts={plannerStore.conflicts}
      alternatives={courseRows}
      {resolvedAlternativeCourses}
      onremove={plannerStore.removeOffering}
      onopenroom={openRoom}
      onswap={swapSection}
    />

    {#if plan && plan.sections.length > 0}
      <section class="planner-side" aria-label="Plan details">
        <h2 class="planner-side__heading">
          Sections ({offerings.length})
          {#if plannerStore.conflicts.length > 0}
            <span class="planner-conflict-badge" role="status">
              {conflictPairs.length} conflict{conflictPairs.length === 1
                ? ""
                : "s"}
            </span>
          {:else if plan && plan.sections.length > 0}
            <span
              class="planner-conflict-badge planner-conflict-badge--clear"
              role="status"
            >
              All clear
            </span>
          {/if}
        </h2>
        {#if conflictPairs.length > 0}
          <ul class="planner-conflicts">
            {#each conflictPairs as pair (pair.label)}
              <li>
                <strong>{pair.label}</strong>,
                {pair.days.join("/")}
                {pair.range}
              </li>
            {/each}
          </ul>
        {/if}
        {#if courseGroups.length > 1}
          <PlannerFindSchedule
            rows={courseRows}
            courseCodes={[
              ...new Set(courseGroups.map((g) => g.courseCode)),
            ]}
            onpick={useSchedule}
          />
        {/if}
        <p class="planner-side__hint" role="note">
          Imported professors stay on this device. Notes you type below sync
          to your account when you're signed in.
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
                    plannerStore.removeOffering(
                      group.courseCode,
                      group.sections[0]?.section ?? "",
                    )}
                >
                  Remove
                </button>
              </div>
              <ul class="planner-offering__parts">
                {#each group.sections as s (s.type + s.section)}
                  <li
                    class="planner-offering__part planner-offering__part--with-note"
                  >
                    <div class="planner-offering__part-head">
                      <span class="planner-offering__part-type">
                        {formatSectionType(s.type)}
                      </span>
                      <span class="planner-offering__part-section">
                        {s.section}
                      </span>
                      <span class="planner-offering__part-time">
                        {(s.schedule ?? []).map(formatScheduleShort).join(", ")}{s.roomCode
                          ? ` in ${s.roomCode}`
                          : isNoRoomNeededClassType(s.type)
                            ? " (no room needed)"
                            : " (room TBA)"}
                      </span>
                    </div>
                    <AmisInstructor term={plan?.termId ?? null} course={s.courseCode} section={s.section} type={s.type} />
                    <input
                      type="text"
                      class="planner-offering__part-note"
                      placeholder="Professor (e.g. Dr. Santos)"
                      aria-label="Professor for {group.courseCode} {s.type} {s.section}"
                      value={s.note ?? ""}
                      oninput={(e) =>
                        plannerStore.updateSectionNote(
                          s.courseCode,
                          s.section,
                          s.type ?? "Class",
                          e.currentTarget.value,
                        )}
                    />
                  </li>
                {/each}
              </ul>
            </li>
          {/each}
        </ul>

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

        {#if planFinals.length > 0}
          <h2 class="planner-side__heading">Final exams</h2>
          <FinalExamsList exams={planFinals} showRoom={true} />
          <p class="planner-finals-note">{FINALS_SCOPE_NOTE}</p>
        {/if}
      </section>
    {/if}
  </div>

  {#if applyDialog}
    <div
      class="apply-dialog-layer"
      data-apply-dialog={applyDialog.kind}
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
              onclick={confirmApplyToAmis}
            >
              Yes, Continue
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
  .planner-top-tools {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    padding: 0.5rem 0.75rem;
  }

  .planner-extension {
    display: flex;
    flex: 1 1 auto;
    flex-wrap: wrap;
    gap: 0.5rem;
    min-width: 0;
    font-size: 0.8125rem;
  }

  .planner-extension a { color: inherit; text-underline-offset: 0.15em; }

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
  .planner-screen {
    /* Shrinkable (flex 1 1) + min-width 0: the .ui-layer parent is a row flex
       pinned to the viewport, so a shrink-0 child inherits its widest row's
       min-content width and pushes the page sideways on phones. Inner rows
       (tabs, week grid) own their horizontal scrolling; the root never does. */
    flex: 1 1 auto;
    min-width: 0;
    /* min-height too: overflow-y stays visible here (unlike the sibling
       screens' overflow: hidden), so without this the automatic min-size is
       content height, the screen outgrows the fixed .ui-layer, and
       .planner-body's overflow-y: auto never engages — the course list
       becomes unscrollable and everything below the fold is unreachable. */
    min-height: 0;
    max-width: 100%;
    overflow-x: clip;
    display: flex;
    flex-direction: column;
    background-color: var(--map-chrome-surface, var(--theme-surface-translucent, rgba(255, 255, 255, 0.98)));
    pointer-events: auto;
  }

  .planner-header {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    gap: 0.5rem;
    min-width: 0;
    padding: calc(env(safe-area-inset-top, 0px) + 0.5rem) 0.75rem 0.5rem;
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
    gap: 0.25rem;
    min-height: 2rem;
    padding: 0.25rem 0.5rem 0.25rem 0.25rem;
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

  /* Enabled actions read as live (tinted, solid border); disabled ones go
     flat grey. Both used to share the same faint pink outline. */
  .planner-action {
    all: unset;
    box-sizing: border-box;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.25rem;
    flex: 0 0 auto;
    padding: 0.5rem 0.75rem;
    border: 1px solid hsl(5, 53%, 62%);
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

  .planner-action--apply {
    border-color: hsl(5, 53%, 42%);
    background: linear-gradient(135deg, hsl(5, 53%, 32%), hsl(5, 60%, 24%));
    color: #fff;
  }

  .planner-action--apply:hover:not(:disabled),
  .planner-action--apply:focus-visible:not(:disabled) {
    background: linear-gradient(135deg, hsl(5, 53%, 38%), hsl(5, 60%, 28%));
    color: #fff;
  }

  .planner-action--apply:disabled {
    border-color: var(--theme-border, hsl(0, 0%, 85%));
    background: var(--theme-surface, white);
    color: var(--theme-text-muted, hsl(0, 0%, 50%));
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

  .apply-dialog__actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 0.5rem;
  }

  .apply-dialog__button {
    padding: 0.45rem 0.9rem;
    border-radius: 0.375rem;
    font: inherit;
    font-size: 0.8125rem;
    font-weight: 600;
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

  .planner-notice {
    flex-shrink: 0;
    background: var(--theme-amber-soft, hsl(38, 92%, 95%));
    border-bottom: 1px solid var(--theme-amber-border, hsl(38, 70%, 85%));
  }

  .planner-disclaimer {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    margin: 0;
    padding: 0.5rem 0.75rem;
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
    content: "";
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
    gap: 0.25rem;
    padding: 0.25rem 0.75rem 0;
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
    background: var(--map-chrome-surface, var(--theme-surface-translucent, rgba(255, 255, 255, 0.98)));
    color: var(--theme-accent-text, hsl(5, 53%, 28%));
  }

  .planner-tab-item--active:hover {
    background: var(--map-chrome-surface, var(--theme-surface-translucent, rgba(255, 255, 255, 0.98)));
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
    gap: 0.25rem;
    padding-inline-end: 0.5rem;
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
    border-color: hsl(5, 53%, 55%);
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

  .planner-conflict-badge {
    margin-left: auto;
    flex: 0 0 auto;
    align-self: center;
    margin-inline-end: 0.25rem;
    padding: 0.25rem 0.75rem;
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
    padding: 0.75rem 0.75rem calc(1rem + env(safe-area-inset-bottom, 0px));
    display: grid;
    grid-template-columns: 17rem auto 18rem;
    gap: 1rem;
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
    display: flex;
    align-items: center;
    gap: 0.5rem;
    margin: 1rem 0 0.5rem;
    font-size: 0.875rem;
    font-weight: 700;
    color: var(--theme-text, hsl(0, 0%, 25%));
  }

  .planner-side__heading:first-child {
    margin-top: 0;
  }

  .planner-conflicts {
    list-style: none;
    margin: 0 0 0.75rem;
    padding: 0.5rem 0.75rem;
    border-radius: 0.5rem;
    background: var(--theme-accent-soft, hsl(0, 85%, 97%));
    color: var(--theme-accent-text, hsl(0, 70%, 32%));
    font-size: 0.8125rem;
    line-height: 1.4;
  }

  .planner-side__hint {
    margin: 0 0 0.75rem;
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
    gap: 0.5rem;
  }

  .planner-offering {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    padding: 0.75rem;
    border: 1px solid var(--theme-border, hsl(0, 0%, 90%));
    border-radius: 0.5rem;
    background: var(--theme-surface, white);
  }

  .planner-offering--group {
    flex-direction: column;
    align-items: stretch;
    gap: 0.5rem;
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
    gap: 0.25rem;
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
    gap: 0.25rem 0.5rem;
  }

  .planner-offering__part-time {
    color: var(--theme-text-2, hsl(0, 0%, 40%));
  }

  /* A visible (dashed) field, so it reads as something you can type in. */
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
    margin: 0.5rem 0 0;
    font-size: 0.75rem;
    color: var(--theme-text-muted, hsl(0, 0%, 50%));
  }

  /* Landscape phones / small tablets: search beside the week, the Sections
     panel below both, instead of three squeezed columns. */
  @media (min-width: 48.0625rem) and (max-width: 64rem) {
    .planner-body,
    .planner-body--no-side {
      grid-template-columns: 15rem minmax(0, 1fr);
    }

    .planner-side {
      grid-column: 1 / -1;
    }
  }

  /* Short viewports (phone landscape): header, notice and tabs took over half
     the height and left a sliver to scroll. Let the whole screen scroll. */
  @media (max-height: 30rem) {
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
    /* Two rows: back, title and term; then the labeled actions. The title no
       longer truncates to "Class ..." and the actions are not mystery icons. */
    .planner-header {
      flex-wrap: wrap;
      gap: 0.5rem;
      padding-left: 0.5rem;
      padding-right: 0.5rem;
    }

    .planner-actions {
      flex: 1 0 100%;
      gap: 0.5rem;
      padding: 0 0 0.25rem;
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

    /* The term chip yields first (its label ellipsizes), not the title. */
    /* Basis 0 keeps it on the title's row (wrap would push it to its own
       line at 320px); max-content stops it growing past its label. */
    .planner-header :global(.term-filter-chip) {
      flex: 1 1 0;
      min-width: 0;
      max-width: max-content;
      margin-left: auto;
    }

    /* Labeled, equal-width actions on their own row. */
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

    /* One line; the full text and the save note are a tap away. */
    .planner-disclaimer {
      min-height: 2rem;
      padding: 0.5rem 0.75rem;
      font-size: 0.8125rem;
    }

    .planner-notice:not([open]) .planner-disclaimer__text {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .planner-save-note {
      padding: 0 0.75rem 0.5rem;
      font-size: 0.8125rem;
    }

    .planner-tabs {
      min-height: 2.75rem;
    }

    /* 44px targets: these were 20px, with Delete one slip from Duplicate.
       Only the open plan shows them so the strip still fits several tabs;
       tap a tab first to rename, copy or delete it. */
    .planner-tab__action,
    .planner-tab__tool {
      width: 2.5rem;
      height: 2.75rem;
    }

    .planner-tab-item:not(.planner-tab-item--active) .planner-tab__actions {
      display: none;
    }

    /* The open tab keeps its name readable next to its actions; the strip
       scrolls sideways when plans run out of room. Its 13rem cap made the
       three 40px actions overlap the name ("Untitled Plan✐"). */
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
      padding: 0.25rem 0.75rem;
      font-size: 0.8125rem;
    }

    .planner-body {
      gap: 0.75rem;
      padding: 0.75rem 0.75rem calc(1rem + env(safe-area-inset-bottom, 0px));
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

    /* Obvious, tappable Remove (border-box: it was 54px tall). */
    .planner-offering__remove {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-height: 2.25rem;
      padding: 0.5rem 0.75rem;
      border: 1px solid var(--theme-accent-border, hsl(0, 60%, 80%));
      font-size: 0.875rem;
    }

    .planner-plain-list {
      gap: 0.5rem;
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
