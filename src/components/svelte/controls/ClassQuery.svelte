<script lang="ts">
  import EntitySkeleton from "@ui/EntitySkeleton.svelte";
  import { onMount } from "svelte";
  import EntityPagination from "./EntityPagination.svelte";
  import ClassRows from "@ui/room/ClassRows.svelte";
  import FinalExamsList from "@ui/room/FinalExamsList.svelte";
  import { fetchAllClasses, fetchClassPage } from "@lib/classes-api";
  import CourseSections from "./CourseSections.svelte";
  import PanelHeader from "@ui/ui/PanelHeader.svelte";
  import {
    fetchFinalExams,
    FINALS_SCOPE_NOTE,
    looksLikeCourseCode,
  } from "@lib/final-exams";
  import { normalizeCourseCode } from "@lib/final-exams/normalize";
  import { queryStore, sidePanelStore, termStore } from "@lib/store.svelte";
  import type { ClassMapValue, FinalExamRow } from "@lib/types";
  import TermSelector from "@ui/TermSelector.svelte";

  const PAGE_SIZE = 25;

  let classes = $state<ClassMapValue[]>([]);
  // Cursor pagination (#412): pageCursor fetched the current page (null = first
  // page); prevCursors stacks the cursors behind it so Previous can walk back.
  let pageCursor = $state<string | null>(null);
  let prevCursors = $state<(string | null)[]>([]);
  let classNextCursor = $state<string | null>(null);
  let classHasMore = $state(false);
  let classesLoading = $state(false);
  let classesError = $state<string | null>(null);

  let finalExams = $state<FinalExamRow[]>([]);

  onMount(() => {
    termStore.init();
  });

  const courseQuery = $derived(normalizeCourseCode(queryStore.queryValue));
  // Every page behind the current one was full (Next only shows on hasMore).
  const classRangeStart = $derived(
    classes.length === 0 ? 0 : prevCursors.length * PAGE_SIZE + 1,
  );
  const classRangeEnd = $derived(
    prevCursors.length * PAGE_SIZE + classes.length,
  );

  // A new query or term invalidates keyset positions: back to the first page.
  $effect(() => {
    courseQuery;
    termStore.activeTermId;
    prevCursors = [];
    pageCursor = null;
  });

  $effect(() => {
    const termId = termStore.activeTermId;
    const prefix = courseQuery;
    const cursor = pageCursor;

    if (!prefix) {
      classes = [];
      classNextCursor = null;
      classHasMore = false;
      classesLoading = false;
      classesError = null;
      return;
    }

    classesLoading = true;
    classesError = null;
    // One course shows whole, every lecture with its labs; a looser search
    // ("CMSC") pages.
    void (
      looksLikeCourseCode(prefix)
        ? fetchAllClasses({ termId, courseCodePrefix: prefix })
        : fetchClassPage({
            termId,
            courseCodePrefix: prefix,
            limit: PAGE_SIZE,
            cursor,
          })
    )
      .then((result) => {
        classes = result.rows;
        classNextCursor = result.nextCursor;
        classHasMore = result.hasMore;
      })
      .catch(() => {
        classes = [];
        classNextCursor = null;
        classHasMore = false;
        classesError = "Couldn't load classes for this course.";
      })
      .finally(() => {
        classesLoading = false;
      });
  });

  $effect(() => {
    const code = courseQuery;
    const termId = termStore.activeTermId;
    if (!code || termId == null || !looksLikeCourseCode(code)) {
      finalExams = [];
      return;
    }

    void fetchFinalExams({ courseCode: code, termId }).then((rows) => {
      finalExams = rows;
    });
  });

  function goNextClassPage() {
    if (!classNextCursor) return;
    prevCursors = [...prevCursors, pageCursor];
    pageCursor = classNextCursor;
  }

  function goPreviousClassPage() {
    if (prevCursors.length === 0) return;
    const stack = prevCursors.slice();
    pageCursor = stack.pop() ?? null;
    prevCursors = stack;
  }

  /** "CMSC 12" also matches CMSC 124 by prefix; the page is for one course. */
  const exact = $derived(
    classesLoading
      ? []
      : classes.filter(
          (row) => normalizeCourseCode(row.courseCode ?? "") === courseQuery,
        ),
  );

  function close() {
    queryStore.clearQuery();
    queryStore.inputValue = "";
    sidePanelStore.closePanel();
  }

  function openBrowseAll() {
    queryStore.updateQuery({
      category: "classes",
      type: "result",
      value: "All classes",
    });
    sidePanelStore.expand();
  }
</script>

<div class="entity-detail class-query-container">
  {#if exact.length > 0}
    <CourseSections title={courseQuery} classes={exact} onclose={close} />
  {:else}
    <PanelHeader
      title={courseQuery || queryStore.queryValue}
      detail={termStore.activeTerm?.label}
      onclose={close}
    />
  {/if}

  <div class="results-list">
    {#if !courseQuery}
      <div class="no-results">
        <p>
          Enter a course code (e.g. CMSC 130) to look up sections and rooms.
        </p>
        <button
          type="button"
          class="entity-footer__link"
          onclick={openBrowseAll}
        >
          Browse all classes →
        </button>
      </div>
    {:else if classesLoading}
      <EntitySkeleton variant="classes" label="Loading classes…" />
    {:else if classesError}
      <div class="no-results">
        <p class="status">{classesError}</p>
        <button
          type="button"
          class="entity-footer__link"
          onclick={() => {
            prevCursors = [];
            pageCursor = null;
            classesError = null;
          }}
        >
          Retry →
        </button>
      </div>
    {:else if classes.length > 0 && exact.length === 0}
      <ClassRows {classes} />
      {#if classHasMore || prevCursors.length > 0}
        <EntityPagination
          rangeStart={classRangeStart}
          rangeEnd={classRangeEnd}
          prevDisabled={prevCursors.length === 0}
          nextDisabled={!classNextCursor}
          onPrevious={goPreviousClassPage}
          onNext={goNextClassPage}
        />
      {/if}
    {:else if exact.length === 0 && looksLikeCourseCode(courseQuery)}
      <div class="no-results">
        <p>
          No sections listed for {courseQuery}{termStore.activeTerm?.label
            ? ` in ${termStore.activeTerm.label}`
            : ""}.
        </p>
        <button
          type="button"
          class="entity-footer__link"
          onclick={openBrowseAll}
        >
          Browse all classes →
        </button>
      </div>
    {/if}
  </div>

  {#if courseQuery}
    <TermSelector />
  {/if}
  {#if finalExams.length > 0}
    <section
      class="entity-list-section finals-section"
      aria-label="Final exams"
    >
      <h3 class="entity-section-heading">Final exams</h3>
      <FinalExamsList exams={finalExams} showRoom />
      <p class="entity-panel-note">{FINALS_SCOPE_NOTE}</p>
    </section>
  {/if}
</div>

<style>
  @import "./entity-detail.css";

  .class-query-container {
    flex: 1 1 0;
    height: 100%;
    overflow: auto;
  }

  .results-list {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    overflow-y: auto;
    padding-right: 0.25rem;
    flex: 1;
  }

  .finals-section {
    gap: 0.375rem;
  }

  .status,
  .no-results p {
    margin: 0;
    font-size: 0.8125rem;
    color: var(--theme-text-2, #71717a);
  }

  .no-results {
    display: flex;
    flex-direction: column;
    gap: 0.375rem;
  }
</style>
