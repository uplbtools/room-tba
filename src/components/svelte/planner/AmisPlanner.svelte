<script lang="ts">
  import { onMount } from "svelte";
  import { plannerStore, sidebarStore, termStore, toastStore } from "@lib/store.svelte";
  import { decodeSharePlan } from "@lib/planner/share-codec";
  import { resolveSharedPlan } from "@lib/planner/import-shared";
  import PlannerScreen from "./PlannerScreen.svelte";

  let ready = $state(false);
  let error = $state("");
  onMount(() => {
    void (async () => {
      try {
        sidebarStore.changeOpened("planner");
        plannerStore.init();
        const params = new URLSearchParams(location.search);
        const raw = params.get("plan");
        const imported = decodeSharePlan(raw);
        await termStore.init();
        if (!termStore.loaded) throw new Error("The term list couldn't load. Reload the planner to try again.");
        if (imported && termStore.terms.some(term => term.id === imported.termId) && localStorage.getItem("rtba:amis-import") !== raw) {
          const resolved = await resolveSharedPlan(imported);
          termStore.activeTermId = imported.termId;
          plannerStore.importShared(imported.termId, resolved.sections);
          localStorage.setItem("rtba:amis-import", raw ?? "");
        }
        plannerStore.ensurePlanForActiveTerm();
        ready = true;
        if (window.parent !== window) window.parent.postMessage({ type: "ROOM_TBA_PLANNER_READY" }, "https://amis.uplb.edu.ph");
      } catch (cause) {
        error = cause instanceof Error ? cause.message : "The planner couldn't load. Reload it to try again.";
      }
    })();
  });
</script>

<main>
  {#if error}
    <p role="alert">{error}</p>
  {:else if ready}
    <PlannerScreen embedded={true} />
    {#if toastStore.message}<p role="status" class="toast">{toastStore.message}</p>{/if}
  {:else}
    <p role="status">Loading your class planner…</p>
  {/if}
</main>

<style>
  main { display: flex; height: 100dvh; min-width: 0; }
  p { margin: 1.5rem; }
  .toast { position: fixed; bottom: 1rem; left: 1rem; padding: 0.75rem 1rem; background: var(--theme-surface, white); border: 1px solid var(--theme-border, #ccc); border-radius: 8px; }
</style>
