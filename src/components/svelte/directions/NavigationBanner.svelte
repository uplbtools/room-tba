<script lang="ts">
  /**
   * Navigation's top instruction banner (#966): the current step in large
   * type ("Walk to UP University Health Service stop", "Board the Forestry
   * jeep", "Get off at …") and what comes next. Takes the search bar's place
   * while navigating. Whole route and Back to me float over the sheet.
   */
  import { darkenForWhiteText } from "@lib/color-contrast";
  import { portal } from "@lib/portal";
  import { findRoom } from "@lib/local/data/utils";
  import DesignIcon from "@ui/DesignIcon.svelte";
  import { directionsStore } from "@lib/store.svelte";
  import { navigationState as nav } from "./navigation-state.svelte";
  import { fitDirectionsRoute } from "./fit-route";

  const step = $derived(nav.step);
  const next = $derived(nav.steps[nav.stepIndex + 1] ?? null);
  const roomCode = $derived(directionsStore.destination?.roomCode);

  let buildingName = $state<string | null>(null);
  $effect(() => {
    const code = roomCode;
    buildingName = null;
    if (!code) return;
    let stale = false;
    void findRoom(code).then((room) => {
      if (!stale) buildingName = room?.building?.name ?? null;
    });
    return () => {
      stale = true;
    };
  });

  const view = $derived.by(() => {
    if (nav.arrived || !step) {
      return roomCode
        ? {
            icon: "stairs",
            text: `Now find ${roomCode}`,
            detail: buildingName && `You’re at ${buildingName}`,
          }
        : {
            icon: "flag",
            text: `Arrived at ${directionsStore.destination?.label ?? "your destination"}`,
            detail: null,
          };
    }
    return {
      icon:
        step.kind === "walk"
          ? "walk"
          : step.kind === "board"
            ? "jeepney"
            : "flag",
      text: step.text,
      detail:
        step.kind === "board"
          ? "Check the signboard or ask the driver"
          : step.kind === "walk" && !next && buildingName
            ? buildingName
            : step.detail,
    };
  });

  const then = $derived(
    nav.arrived
      ? null
      : next
        ? next.text.charAt(0).toLowerCase() + next.text.slice(1)
        : roomCode
          ? "find the room inside"
          : null,
  );

  function overview() {
    // Leave follow mode so the camera stays on the whole route.
    directionsStore.releaseCamera();
    fitDirectionsRoute(700);
  }
</script>

{#if directionsStore.navigating && nav.journey}
  <div class="nav-banner">
    <div
      class="card"
      role="status"
      aria-live="polite"
      style:background={step?.color && !nav.arrived
        ? darkenForWhiteText(step.color)
        : undefined}
    >
      <DesignIcon name={view.icon} size={28} />
      <div>
        <p class="text">{view.text}</p>
        {#if view.detail}<p>{view.detail}</p>{/if}
      </div>
    </div>
    <div class="row">
      {#if then}<p class="pill">Then: {then}</p>{/if}
    </div>
  </div>
  <!-- Over the sheet, by the map's own controls. -->
  <div class="camera" use:portal={".app-layout"}>
    <button type="button" class="pill" onclick={overview}>
      <DesignIcon name="route" size={18} />
      Whole route
    </button>
    {#if !directionsStore.cameraFollowing}
      <button
        type="button"
        class="pill main"
        onclick={() => directionsStore.recenter()}
      >
        <DesignIcon name="locate" size={18} />
        Back to me
      </button>
    {/if}
  </div>
{/if}

<style>
  .camera {
    position: fixed;
    bottom: 1.5rem;
    left: 50%;
    z-index: var(--z-map-tools, 15);
    display: flex;
    gap: 0.5rem;
    translate: -50% 0;
  }

  @media (max-width: 47.99rem) {
    .camera {
      top: calc(var(--bottom-sheet-top, 60dvh) - 2.25rem);
      bottom: auto;
      left: 0.75rem;
      translate: 0 -100%;
    }
  }

  .nav-banner {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    width: 100%;
  }

  .card {
    display: flex;
    align-items: center;
    gap: 0.875rem;
    padding: 0.875rem 1rem;
    border-radius: var(--radius-2xl);
    background: var(--theme-accent-fill);
    box-shadow: var(--shadow-panel);
    color: #fff;
    font-size: 0.875rem;
    line-height: 1.4;
    pointer-events: auto;
  }

  .card > div {
    min-width: 0;
  }

  .text {
    font-size: 1.25rem;
    font-weight: 700;
    line-height: 1.25;
    overflow-wrap: anywhere;
  }

  .row {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }

  .pill {
    display: inline-flex;
    align-items: center;
    gap: 0.375rem;
    padding: 0.5rem 0.75rem;
    border-radius: var(--radius-full);
    background: var(--theme-surface);
    box-shadow: var(--shadow-control);
    color: var(--theme-text);
    font-size: 0.875rem;
    line-height: 1.4;
  }

  .pill.main {
    background: var(--theme-accent-fill);
    color: #fff;
  }

  button.pill {
    position: relative;
    font-weight: 600;
    pointer-events: auto;
    cursor: pointer;
  }

  /* 36px tall to look at, 44px to tap. */
  button.pill::after {
    content: "";
    position: absolute;
    inset: -0.25rem 0;
  }

  button.pill:focus-visible {
    outline: 3px solid var(--theme-focus);
  }
</style>
