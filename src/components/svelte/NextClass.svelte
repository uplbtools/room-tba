<script lang="ts">
  import { onMount } from "svelte";
  import { plannerStore, termStore, sidebarStore } from "@lib/store.svelte";
  import { buildAgenda } from "@lib/today-agenda";
  import { isDateWithinTerm } from "@lib/term-calendar";
  import { getRoomCoords } from "@lib/local/data/utils";
  import EntityDirectionsChip from "./controls/EntityDirectionsChip.svelte";

  let { detailed = false }: { detailed?: boolean } = $props();
  let now = $state(new Date());
  onMount(() => {
    const timer = setInterval(() => now = new Date(), 30000);
    return () => clearInterval(timer);
  });
  const next = $derived.by(() => {
    const term = termStore.activeTerm;
    if (term && !isDateWithinTerm(term, now)) return;
    const minutes = ((now.getUTCHours() + 8) % 24) * 60 + now.getUTCMinutes();
    const today = buildAgenda(plannerStore.activePlan?.sections ?? [], { now, days: 1 })[0];
    return today?.entries.find(entry => entry.startMin >= minutes);
  });
  let coords = $state<Awaited<ReturnType<typeof getRoomCoords>> | null>(null);
  $effect(() => {
    const room = next?.roomCode;
    coords = null;
    if (!room) return;
    let stale = false;
    getRoomCoords(room).then(value => { if (!stale) coords = value; }).catch(() => {});
    return () => { stale = true; };
  });
</script>

{#if next}
  <section class="next-class" aria-label="Next class">
    <strong>Next class</strong>
    <h2>{next.courseCode} {next.type} {next.section}</h2>
    {#if detailed && next.courseTitle}<p>{next.courseTitle}</p>{/if}
    {#if next.roomCode}<p>{next.roomCode}</p>{/if}
    <p>{next.timeLabel}</p>
    {#if coords}
      <EntityDirectionsChip onstart={() => sidebarStore.changeOpened("map")} primary toolbar={false} lat={coords[1]} lon={coords[0]} destinationLabel={next.roomCode ?? next.courseCode} />
    {/if}
  </section>
{/if}
<style>
  section { display:grid; gap:0.25rem; line-height:1.5; color:var(--theme-text); }
  strong { color:var(--theme-accent-text); font-size:0.875rem; font-weight:600; }
  h2 { font-size:1.5rem; line-height:1.33; font-weight:700; }
  p:last-of-type { color:var(--theme-text-2); }
  section :global(button) { margin-top:0.5rem; width:100%; justify-content:center; border-radius:1rem; min-height:2.75rem; }
</style>
