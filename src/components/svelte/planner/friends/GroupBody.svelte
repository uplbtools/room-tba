<script lang="ts">
  import ChevronRight from "@lucide/svelte/icons/chevron-right";
  import Copy from "@lucide/svelte/icons/copy";
  import Plus from "@lucide/svelte/icons/plus";
  import { onMount } from "svelte";
  import { SvelteSet } from "svelte/reactivity";
  import {
    fetchGroupVersion,
    groupAction,
    GroupRequestError,
  } from "@lib/planner-groups-api";
  import { fetchAllClasses } from "@lib/classes-api";
  import {
    groupClassesByOffering,
    offeringGroupKey,
    type ClassOfferingGroup,
  } from "@lib/class-offering-groups";
  import {
    friendsStore as friends,
    plannerStore,
    sidebarStore,
    termStore,
    toastStore as toast,
  } from "@lib/store.svelte";
  import { sectionBlocks } from "@lib/planner/conflicts";
  import { formatMinutesRange } from "@lib/planner/format";
  import {
    bestWindows,
    dayCount,
    formatGroupSummary,
    freeCounts,
    sameClass,
    type BestWindow,
    type Busy,
  } from "@lib/planner/friends";
  import type {
    GroupBlock,
    GroupMemberView,
    GroupView,
  } from "@lib/planner/group-view";
  import { timeAgo } from "@lib/planner/time-ago";
  import FriendForm from "./FriendForm.svelte";
  import GroupGrid from "./GroupGrid.svelte";
  import GroupHeader from "./GroupHeader.svelte";
  import GroupMembers from "./GroupMembers.svelte";
  import GroupMenu from "./GroupMenu.svelte";
  import PlanTogether from "./PlanTogether.svelte";
  import SlotDetail from "./SlotDetail.svelte";
  import ShareSettings from "./ShareSettings.svelte";
  import MemberList from "./MemberList.svelte";

  type Props = { view: GroupView; refresh: () => Promise<void> };
  const { view, refresh }: Props = $props();

  const joined = $derived(friends.get(view.code));
  let looking = $state(false);
  const hidden = new SvelteSet<number>();
  const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  type Slot = { dayIndex: number; startMin: number; endMin: number };
  let selected = $state<Slot | null>(null);
  let previewBlocks = $state<Busy[]>([]);
  let isOwner = $state(false);
  let myMemberId = $state<number | null>(null);
  let list = $state<MemberList>();
  let shownAt = $state(Date.now());
  let offline = $state(false);
  let version: string | null = null;

  const myPlan = $derived(
    joined
      ? friends.planFor(joined)
      : plannerStore.plans.find((p) => p.termId === view.termId),
  );
  const myAddedKeys = $derived(
    new Set(
      (myPlan?.sections ?? [])
        .map((s) => offeringGroupKey(s.courseCode, s.section))
        .filter((k): k is string => k !== null),
    ),
  );
  const myPlannedCourses = $derived(
    new Set((myPlan?.sections ?? []).map((s) => s.courseCode)),
  );
  const myBlocks = $derived<GroupBlock[]>(
    (myPlan?.sections ?? []).flatMap((s) =>
      sectionBlocks(s).map((b) => ({
        dayIndex: b.dayIndex,
        startMin: b.startMin,
        endMin: b.endMin,
        courseCode: s.courseCode,
        section: s.section,
        type: s.type,
        roomCode: s.roomCode,
      })),
    ),
  );

  const checked = $derived(view.members.filter((m) => !hidden.has(m.id)));
  const checkedForFit = $derived(
    myMemberId == null
      ? checked
      : checked.map((m) =>
          m.id === myMemberId && !m.showClasses
            ? { ...m, showClasses: true, blocks: myBlocks }
            : m,
        ),
  );
  const days = $derived(dayCount(view.members.map((m) => m.blocks)));
  const counts = $derived(
    freeCounts(
      checked.map((m) => m.blocks),
      days,
    ),
  );
  const best = $derived(bestWindows(counts, checked.length));
  const everyone = $derived(best[0]?.free === checked.length);
  const same = $derived(
    sameClass(
      checked
        .filter((m) => m.showClasses)
        .map((m) => ({ name: m.name, blocks: m.blocks })),
    ),
  );
  const term = $derived(termStore.terms.find((t) => t.id === view.termId));
  const termName = $derived(
    term?.semester === "1"
      ? "1st sem"
      : term?.semester === "2"
        ? "2nd sem"
        : term?.semester === "midyear"
          ? "Midyear"
          : (term?.label ?? ""),
  );
  const people = $derived(
    `${view.members.length} ${view.members.length === 1 ? "person" : "people"}`,
  );
  const latest = $derived(
    view.members
      .map((m) => m.updatedAt ?? "")
      .reduce((a, b) => (a > b ? a : b), ""),
  );
  const sub = $derived(
    offline
      ? `Offline, showing ${new Date(shownAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`
      : [termName, people, latest && `updated ${timeAgo(latest)}`]
          .filter(Boolean)
          .join(", "),
  );
  const heading = $derived(
    checked.length === 1
      ? checked[0]?.id === myMemberId
        ? "Your free time"
        : `${checked[0]?.name}'s free time`
      : everyone
        ? "Everyone's free"
        : "Most people free",
  );

  const range = (w: BestWindow) =>
    formatMinutesRange(w.startMin, w.endMin).replace("–", " to ");

  function toggle(id: number, on: boolean) {
    if (on) hidden.delete(id);
    else hidden.add(id);
    selected = null;
  }

  function pick(dayIndex: number, startMin: number) {
    selected = { dayIndex, startMin, endMin: startMin + 30 };
  }

  function openPlanner() {
    termStore.setTerm(view.termId);
    sidebarStore.changeOpened("planner");
  }

  async function copyFreeTimes() {
    const url = `${location.origin}/planner/friends/${view.code}`;
    const text = formatGroupSummary(view.name, checked.length, best, url);
    try {
      await navigator.clipboard.writeText(text);
      toast.show("Free times copied for your group chat.", "success");
    } catch {
      toast.show("Couldn't copy free times.", "error");
    }
  }

  /** Adds or removes a section in the plan this group sees, then shows the group the result. */
  async function toggleOffering(offering: ClassOfferingGroup) {
    const { courseCode, section } = offering;
    const added = myAddedKeys.has(offeringGroupKey(courseCode, section) ?? "");
    termStore.setTerm(view.termId);
    if (myPlan) plannerStore.selectPlan(myPlan.id);
    if (added) plannerStore.removeSections(offering.sections);
    else plannerStore.replaceCourse(courseCode, offering.sections);
    toast.show(
      `${added ? "Removed" : "Added"} ${courseCode} ${section}`,
      added ? "info" : "success",
    );
    await friends.publishAll();
    await refresh().catch(() => (offline = true));
  }

  async function joinFriendSection(courseCode: string, section: string) {
    try {
      const { rows } = await fetchAllClasses({
        termId: view.termId,
        courseCodePrefix: courseCode,
      });
      const match = groupClassesByOffering(rows).find(
        (o) =>
          o.courseCode === courseCode &&
          o.sections.some((s) => s.section === section),
      );
      if (match) await toggleOffering(match);
      else
        toast.show(
          `Couldn't find ${courseCode} ${section} in this term.`,
          "error",
        );
    } catch {
      toast.show("Couldn't add that section.", "error");
    }
  }

  async function loadMe() {
    if (!joined) return;
    try {
      const me = await groupAction("me", view.code, { token: friends.token });
      isOwner = me.isOwner;
      myMemberId = me.memberId;
    } catch (e) {
      if (e instanceof GroupRequestError && [401, 404].includes(e.status))
        friends.remove(view.code);
    }
  }

  async function remove(member: GroupMemberView) {
    if (!joined || !confirm(`Remove ${member.name} from this group?`)) return;
    try {
      await groupAction("remove", view.code, {
        token: friends.token,
        memberId: member.id,
      });
      await refresh();
    } catch {
      toast.show("Couldn't remove them.", "error");
    }
  }

  async function invite() {
    const url = `${location.origin}/planner/friends/${view.code}`;
    const text = "Add your sched to our group on Room TBA";
    try {
      if (navigator.share && matchMedia("(pointer: coarse)").matches) {
        await navigator.share({ text, url });
      } else {
        await navigator.clipboard.writeText(`${text}\n${url}`);
        toast.show("Link copied. Paste it in your group chat.", "success");
      }
    } catch (error) {
      if ((error as Error).name !== "AbortError")
        toast.show("Couldn't copy the link.", "error");
    }
  }

  async function check() {
    await friends.publishAll();
    void loadMe();
    if (document.visibilityState !== "visible") return;
    try {
      const stamp = await fetchGroupVersion(view.code);
      if (stamp !== version) await refresh();
      version = stamp;
      offline = false;
      shownAt = Date.now();
    } catch (e) {
      if (e instanceof GroupRequestError && e.status === 404) await refresh();
      else offline = true;
    }
  }

  async function onJoined() {
    await refresh().catch(() => (offline = true));
    await loadMe();
  }

  onMount(() => {
    void check();
    const poll = setInterval(check, 60_000);
    return () => clearInterval(poll);
  });
</script>

<svelte:document onvisibilitychange={check} />
<svelte:window ononline={check} onoffline={() => (offline = true)} />

<GroupHeader title={view.name} {sub}>
  {#snippet menu()}
    {#if joined}
      <GroupMenu
        membership={joined}
        {isOwner}
        name={view.name}
        onInvite={invite}
        onPeople={() => list?.open()}
        onChange={refresh}
      />
    {/if}
  {/snippet}
</GroupHeader>

<div class="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-6">
  {#if !joined && !looking}
    <section
      class="border-b border-border bg-elevated p-3"
      aria-labelledby="group-join"
    >
      <h2 id="group-join" class="mb-3 text-[0.9375rem] font-semibold text-ink">
        Add your schedule
      </h2>
      <FriendForm
        termId={view.termId}
        code={view.code}
        groupName={view.name}
        onDone={onJoined}
      />
      <button
        type="button"
        class="mt-2 min-h-11 w-full cursor-pointer text-[0.9375rem] text-muted underline"
        onclick={() => (looking = true)}>Just looking</button
      >
    </section>
  {/if}
  {#if joined && (myPlan?.sections.length ?? 0) === 0}
    <div
      class="flex items-center justify-between gap-2 border-b border-border bg-elevated px-3 py-2"
    >
      <span class="text-sm text-muted">Your plan has no classes yet.</span>
      <button
        type="button"
        onclick={openPlanner}
        class="inline-flex cursor-pointer min-h-9 shrink-0 items-center rounded-full bg-[var(--theme-accent-fill,#7b1113)] px-3 text-sm font-semibold text-white"
      >
        Open planner
      </button>
    </div>
  {/if}
  <div
    class="mx-auto max-w-6xl md:grid md:grid-cols-[24rem_minmax(0,1fr)] md:gap-x-6"
  >
    <div class="min-w-0">
      <GroupMembers
        members={view.members}
        {hidden}
        onToggle={toggle}
        onInvite={invite}
        onMore={() => list?.open()}
        soloInvite={view.members.length === 1}
      />

      <section
        class="border-t border-border px-3 py-3"
        aria-labelledby="group-best"
      >
        <div class="mb-1 flex items-center justify-between gap-2">
          <h2 id="group-best" class="text-[0.9375rem] font-semibold text-ink">
            {heading}
          </h2>
          {#if best.length > 0}
            <button
              type="button"
              class="inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-full border border-border-input px-2.5 text-xs font-semibold text-ink hover:bg-border"
              onclick={copyFreeTimes}
            >
              <Copy size={12} aria-hidden="true" />
              Copy
            </button>
          {/if}
        </div>
        {#if checked.length === 0}
          <p class="py-2 text-sm text-muted">Check at least one person.</p>
        {:else if best.length === 0}
          <p class="py-2 text-sm text-muted">
            No time works for the people checked this week.
          </p>
        {:else}
          <ul class="m-0 list-none p-0">
            {#each best as window (`${window.dayIndex}-${window.startMin}`)}
              <li>
                <button
                  type="button"
                  class="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-lg px-1 text-left text-[0.9375rem] text-ink hover:bg-border/60"
                  onclick={() => (selected = window)}
                >
                  <span class="w-10 font-semibold">{DAYS[window.dayIndex]}</span
                  >
                  <span class="flex-1">{range(window)}</span>
                  <span class="text-muted tabular-nums"
                    >{window.free}/{checked.length}</span
                  >
                  <ChevronRight
                    size={16}
                    class="text-muted"
                    aria-hidden="true"
                  />
                </button>
              </li>
            {/each}
          </ul>
        {/if}
      </section>

      {#if !view.readOnly}
        <PlanTogether
          code={view.code}
          termId={view.termId}
          members={checkedForFit}
          addedKeys={myAddedKeys}
          plannedCourses={myPlannedCourses}
          onToggle={toggleOffering}
          onPreview={(blocks) => (previewBlocks = blocks)}
        />
      {/if}
    </div>
    <div class="min-w-0">
      <div class="border-t border-border pt-3 md:border-t-0">
        <GroupGrid
          {counts}
          total={checked.length}
          mine={joined ? myBlocks : []}
          preview={previewBlocks}
          highlight={selected}
          onPick={pick}
        />
      </div>

      {#if same.length > 0}
        <section
          class="border-t border-border px-3 pt-3"
          aria-labelledby="group-same"
        >
          <h2
            id="group-same"
            class="mb-1 text-[0.9375rem] font-semibold text-ink"
          >
            Same class
          </h2>
          <ul class="m-0 list-none p-0">
            {#each same as entry (entry.label)}
              {@const key =
                offeringGroupKey(entry.courseCode, entry.section) ?? ""}
              {@const inMine = myAddedKeys.has(key)}
              <li
                class="flex min-h-11 items-center justify-between gap-2 text-[0.9375rem] text-ink"
              >
                <div class="min-w-0 flex-1">
                  <span class="font-semibold">{entry.label}</span>
                  <span class="ml-1 text-sm text-muted"
                    >{entry.names.join(", ")}</span
                  >
                </div>
                {#if !view.readOnly && !inMine}
                  <button
                    type="button"
                    class="inline-flex min-h-8 shrink-0 cursor-pointer items-center gap-1 rounded-full border border-border-input bg-elevated px-2.5 text-xs font-semibold text-ink hover:bg-border"
                    onclick={() =>
                      joinFriendSection(entry.courseCode, entry.section)}
                  >
                    <Plus size={12} aria-hidden="true" />
                    Add
                  </button>
                {/if}
              </li>
            {/each}
          </ul>
        </section>
      {/if}
      {#if joined}
        <ShareSettings membership={joined} onChange={refresh} />
      {/if}
    </div>
  </div>
  {#if selected}
    <div
      class="sticky bottom-0 z-10 bg-elevated pb-2 shadow-[0_-4px_12px_hsl(0_0%_0%/0.08)]"
    >
      <SlotDetail
        slot={selected}
        members={checked}
        addedKeys={myAddedKeys}
        onAddSection={view.readOnly ? undefined : joinFriendSection}
        onClose={() => (selected = null)}
      />
    </div>
  {/if}
</div>

<MemberList
  bind:this={list}
  members={view.members}
  {hidden}
  onToggle={toggle}
  onRemove={isOwner ? remove : undefined}
/>
