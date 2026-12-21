<script lang="ts">
  import Plus from "@lucide/svelte/icons/plus";
  import X from "@lucide/svelte/icons/x";
  import { offeringGroupKey } from "@lib/class-offering-groups";
  import { formatMinutesRange } from "@lib/planner/format";
  import type { GroupMemberView } from "@lib/planner/group-view";

  type Slot = { dayIndex: number; startMin: number; endMin: number };
  type Props = {
    slot: Slot;
    members: GroupMemberView[];
    addedKeys?: Set<string>;
    onAddSection?: (courseCode: string, section: string) => void;
    onClose: () => void;
  };
  const { slot, members, addedKeys, onAddSection, onClose }: Props = $props();

  const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const busyBlock = (m: GroupMemberView) =>
    m.blocks.find(
      (b) =>
        b.dayIndex === slot.dayIndex &&
        b.startMin < slot.endMin &&
        b.endMin > slot.startMin,
    );
  const busy = $derived(members.filter((m) => busyBlock(m)));
  const free = $derived(members.filter((m) => !busyBlock(m)));
  const when = $derived(
    `${DAYS[slot.dayIndex]} ${formatMinutesRange(slot.startMin, slot.endMin).replace("–", " to ")}`,
  );
  const detail = (m: GroupMemberView) => {
    const b = busyBlock(m);
    if (!b?.courseCode) return "";
    return ` (${b.courseCode} ${b.section}${b.roomCode ? `, ${b.roomCode}` : ""})`;
  };
  const joinableSections = $derived.by(() => {
    if (!onAddSection) return [];
    const seen = new Map<string, { courseCode: string; section: string }>();
    for (const m of busy) {
      const b = busyBlock(m);
      if (!b?.courseCode || !b.section) continue;
      const key = offeringGroupKey(b.courseCode, b.section);
      if (!key || addedKeys?.has(key) || seen.has(key)) continue;
      seen.set(key, { courseCode: b.courseCode, section: b.section });
    }
    return [...seen.values()];
  });
</script>

<section
  class="border-t border-border px-3 pt-3"
  aria-label="Who is free {when}"
>
  <div class="flex items-center justify-between">
    <h2 class="text-[0.9375rem] font-semibold text-ink">
      {when}, {free.length} of {members.length} free
    </h2>
    <button
      type="button"
      class="grid size-11 cursor-pointer place-items-center rounded-full text-ink hover:bg-border"
      onclick={onClose}
      aria-label="Close"
    >
      <X size={18} aria-hidden="true" />
    </button>
  </div>
  <p class="mb-1 text-[0.9375rem] text-ink">
    <span class="font-semibold">Free</span>
    {free.length ? free.map((m) => m.name).join(", ") : "Nobody"}
  </p>
  <p class="text-[0.9375rem] text-ink">
    <span class="font-semibold">Busy</span>
    {busy.length ? busy.map((m) => m.name + detail(m)).join(", ") : "Nobody"}
  </p>
  {#if joinableSections.length > 0 && onAddSection}
    <div class="mt-2 flex flex-wrap gap-2">
      {#each joinableSections as item (`${item.courseCode}::${item.section}`)}
        <button
          type="button"
          class="inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-full border border-border-input bg-card px-3 text-sm font-semibold text-ink hover:bg-border"
          onclick={() => onAddSection(item.courseCode, item.section)}
        >
          <Plus size={14} aria-hidden="true" />
          Add {item.courseCode}
          {item.section}
        </button>
      {/each}
    </div>
  {/if}
</section>
