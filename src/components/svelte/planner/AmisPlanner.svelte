<script lang="ts">
  import { onMount } from "svelte";
  import { plannerStore, sidebarStore, termStore, toastStore } from "@lib/store.svelte";
  import { decodeSharePlan } from "@lib/planner/share-codec";
  import { resolveSharedPlan } from "@lib/planner/import-shared";
  import { PLANNER_PROGRAM_KEY } from "@lib/planner/program-courses";
  import { writeLocalJson } from "@lib/locStorage";
  import PlannerScreen from "./PlannerScreen.svelte";
  import { setLiveClasses } from "@lib/amis/live-classes";

  const AMIS_ORIGIN = "https://amis.uplb.edu.ph";
  const PROGRAM_CODE_RE = /^[A-Z0-9-]{2,20}$/;

  let ready = $state(false);
  let error = $state("");
  let externalProgram = $state("");
  let liveLoads = $state(0);

  function applyProgram(raw: string | null | undefined) {
    const upper = (raw ?? "").trim().toUpperCase();
    if (!PROGRAM_CODE_RE.test(upper)) return;
    externalProgram = upper;
    writeLocalJson(PLANNER_PROGRAM_KEY, upper);
  }

  async function applyIncomingPlan(
    rawPlan: string | null | undefined,
    rawTerm: number | null | undefined,
    { dedupe }: { dedupe: boolean },
  ): Promise<boolean> {
    const imported = decodeSharePlan(rawPlan ?? null);
    if (
      imported &&
      termStore.terms.some((term) => term.id === imported.termId) &&
      (!dedupe || localStorage.getItem("rtba:amis-import") !== rawPlan)
    ) {
      const resolved = await resolveSharedPlan(imported);
      termStore.activeTermId = imported.termId;
      plannerStore.importShared(imported.termId, resolved.sections);
      localStorage.setItem("rtba:amis-import", rawPlan ?? "");
      return true;
    }
    if (
      rawTerm != null &&
      Number.isInteger(rawTerm) &&
      termStore.terms.some((term) => term.id === rawTerm)
    ) {
      termStore.activeTermId = rawTerm;
    }
    return false;
  }

  function openGradeSim(payload: { term: number; codes: string[] }) {
    if (window.parent !== window) {
      window.parent.postMessage(
        { type: "ROOM_TBA_OPEN_GRADESIM", ...payload },
        AMIS_ORIGIN,
      );
    }
  }

  onMount(() => {
    let destroyed = false;

    const onMessage = (event: MessageEvent) => {
      if (event.origin !== AMIS_ORIGIN || event.source !== window.parent) return;
      const data = event.data as {
        type?: unknown;
        term?: unknown;
        plan?: unknown;
        program?: unknown;
      } | null;
      if (data?.type === "ROOM_TBA_LIVE_CLASSES") {
        const classes = (data as { classes?: unknown }).classes;
        if (typeof data.term === "number" && Array.isArray(classes) && classes.length <= 20000) {
          if (setLiveClasses(data.term, classes) > 0) liveLoads += 1;
        }
        return;
      }
      if (data?.type !== "ROOM_TBA_IMPORT_PLAN") return;
      void (async () => {
        applyProgram(typeof data.program === "string" ? data.program : null);
        const imported = await applyIncomingPlan(
          typeof data.plan === "string" ? data.plan : null,
          typeof data.term === "number" ? data.term : null,
          { dedupe: false },
        );
        if (destroyed) return;
        plannerStore.ensurePlanForActiveTerm();
        if (imported) toastStore.show("Loaded courses from GradeSim.", "success");
      })();
    };

    void (async () => {
      try {
        sidebarStore.changeOpened("planner");
        plannerStore.init();
        const params = new URLSearchParams(location.search);
        applyProgram(params.get("program"));
        const raw = params.get("plan");
        const termParam = Number(params.get("term"));
        await termStore.init();
        if (destroyed) return;
        if (!termStore.loaded) throw new Error("The term list couldn't load. Reload the planner to try again.");
        await applyIncomingPlan(
          raw,
          Number.isInteger(termParam) && termParam > 0 ? termParam : null,
          { dedupe: true },
        );
        if (destroyed) return;
        plannerStore.ensurePlanForActiveTerm();
        ready = true;
        window.addEventListener("message", onMessage);
        if (window.parent !== window) window.parent.postMessage({ type: "ROOM_TBA_PLANNER_READY" }, AMIS_ORIGIN);
      } catch (cause) {
        error = cause instanceof Error ? cause.message : "The planner couldn't load. Reload it to try again.";
      }
    })();

    return () => {
      destroyed = true;
      window.removeEventListener("message", onMessage);
    };
  });
</script>

<main>
  {#if error}
    <p role="alert">{error}</p>
  {:else if ready}
    {#key liveLoads}
      <PlannerScreen embedded={true} {externalProgram} onOpenGradeSim={openGradeSim} />
    {/key}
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
