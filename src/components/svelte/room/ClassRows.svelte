<script lang="ts">
  import { isNoRoomNeededClassType } from "@lib/amis/room-scheduled-types";
  import { classTypeName } from "@lib/room-day";
  import { groupClassesByOffering } from "@lib/class-offering-groups";
  import { openCourseClasses } from "@lib/search-select";
  import type { ClassMapValue } from "@lib/types";
  import Row from "@ui/ui/Row.svelte";

  /** Classes of many courses, one row per section; its page has the rest. */
  let { classes }: { classes: ClassMapValue[] } = $props();

  const groups = $derived(groupClassesByOffering(classes));

  function summary(row: ClassMapValue): string {
    const room =
      row.roomCode ??
      (isNoRoomNeededClassType(row.type) ? "no room needed" : "room TBA");
    return [classTypeName(row.type), row.schedule?.join("; ") || "time TBA", room]
      .filter(Boolean)
      .join(", ");
  }
</script>

<ul aria-label="Classes">
  {#each groups as group (group.key)}
    <Row
      title={`${group.courseCode} ${group.section}`}
      detail={[group.courseTitle, ...group.sections.map(summary)]
        .filter(Boolean)
        .join(". ")}
      onclick={() => openCourseClasses(group.courseCode)}
    />
  {/each}
</ul>
