<script lang="ts">
  import { onMount } from "svelte";
  import {
    getBasemapProvider,
    onBasemapProviderChange,
  } from "@lib/basemap-provider";
  import { mapViewStore } from "@lib/store.svelte";
  import { onlineStatus } from "@lib/stores/online-status.svelte";
  import Notice from "@ui/ui/Notice.svelte";

  /** One choice between the drawn map and satellite photos. */

  // Satellite tiles need a working MapTiler key. Gate on the provider that
  // actually served the basemap: a rejected key (#863) falls back to a
  // keyless basemap, and satellite would 403 the same way.
  let basemapProvider = $state(getBasemapProvider());
  onMount(() => onBasemapProviderChange((next) => (basemapProvider = next)));
  const satelliteAvailable = $derived(
    basemapProvider === "maptiler" && onlineStatus.online,
  );

  const options = $derived([
    { id: "default", label: "Default", disabled: false },
    {
      id: "satellite",
      label: "Satellite",
      disabled: !satelliteAvailable,
    },
  ] as const);

  const selected = $derived(mapViewStore.satellite ? "satellite" : "default");

  function choose(id: "default" | "satellite") {
    const on = id === "satellite";
    if (on && !satelliteAvailable) return;
    if (mapViewStore.satellite !== on) mapViewStore.toggleSatellite();
  }

  let groupEl = $state<HTMLDivElement | null>(null);

  function handleKeydown(event: KeyboardEvent) {
    const forward = event.key === "ArrowRight" || event.key === "ArrowDown";
    const back = event.key === "ArrowLeft" || event.key === "ArrowUp";
    if (!forward && !back) return;
    event.preventDefault();
    const enabled = options.filter((option) => !option.disabled);
    const index = enabled.findIndex((option) => option.id === selected);
    const next =
      enabled[(index + (forward ? 1 : -1) + enabled.length) % enabled.length];
    if (!next) return;
    choose(next.id);
    queueMicrotask(() =>
      groupEl
        ?.querySelector<HTMLButtonElement>('[aria-checked="true"]')
        ?.focus(),
    );
  }
</script>

<div class="picker">
  <div
    bind:this={groupEl}
    class="choices"
    role="radiogroup"
    aria-label="Map style"
    tabindex="-1"
    onkeydown={handleKeydown}
  >
    {#each options as option (option.id)}
      {@const checked = selected === option.id}
      <button
        type="button"
        role="radio"
        aria-checked={checked}
        aria-describedby={option.disabled ? "map-style-note" : undefined}
        tabindex={checked ? 0 : -1}
        disabled={option.disabled}
        onclick={() => choose(option.id)}
      >
        <!-- A few blocks, a lawn and a path, in the map's own colors. -->
        <svg
          class={option.id}
          viewBox="0 0 164 56"
          preserveAspectRatio="xMinYMin slice"
          aria-hidden="true"
        >
          <path class="lawn" d="M102 28 131 13 117 0h47v56h-47z" />
          <path
            class="block"
            d="m0-2 27-2 7 15L65 4l33 62-9-1-24-60-31 14 12 25-31 14L0 25zM74-2h40l6 18-30 14z"
          />
          <path class="path" d="m130 0-7 32 2 18 39-20M125 50l-8 6" />
        </svg>
        {option.label}{checked ? ", on" : ""}
      </button>
    {/each}
  </div>
  {#if !satelliteAvailable}
    <div id="map-style-note">
      <Notice
        icon="offline"
        title={onlineStatus.online
          ? "Satellite isn’t available right now."
          : "You’re offline. Satellite needs internet."}
      />
    </div>
  {/if}
</div>

<style>
  .picker {
    display: grid;
    gap: 0.75rem;
  }

  .choices {
    display: grid;
    grid-template-columns: 1fr 1fr;
    align-items: start;
    gap: 0.5rem;
  }

  .choices:focus {
    outline: none;
  }

  button {
    display: grid;
    gap: 0.375rem;
    min-width: 0;
    padding: 0.25rem 0.25rem 0.75rem;
    border: 1px solid var(--theme-line);
    border-radius: var(--radius-xl);
    font-size: 0.875rem;
    font-weight: 600;
    line-height: 1.3;
    text-align: center;
    cursor: pointer;
  }

  button[aria-checked="true"] {
    border: 2px solid var(--theme-accent-text);
    color: var(--theme-accent-text);
  }

  button:disabled {
    color: var(--theme-text-muted);
    cursor: default;
  }

  button:disabled svg {
    opacity: 0.55;
  }

  button:focus-visible {
    outline: 3px solid var(--theme-focus);
    outline-offset: 2px;
  }

  svg {
    --ground: #f3f6f1;
    --block: #e4deda;
    --edge: #bcb3ad;
    --lawn: #d3e9ce;
    --path: #fff;
    display: block;
    width: 100%;
    height: 3.5rem;
    border-radius: 0.5rem;
    background: var(--ground);
  }

  :global([data-theme="dark"]) svg {
    --ground: #1a1917;
    --block: #3a3432;
    --edge: #5e5552;
    --lawn: #2a362a;
    --path: #4d4643;
  }

  svg.satellite {
    --ground: #9b928f;
    --block: #928882;
    --edge: #7e736d;
    --lawn: #8b8f80;
    --path: #b0a8a4;
  }

  .lawn {
    fill: var(--lawn);
  }

  .block {
    fill: var(--block);
    stroke: var(--edge);
  }

  .path {
    fill: none;
    stroke: var(--path);
    stroke-dasharray: 5 4;
    stroke-width: 4;
  }
</style>
