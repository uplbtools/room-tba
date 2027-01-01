<script lang="ts">
  import type { HTMLInputAttributes } from "svelte/elements";
  /**
   * GMaps-style From / To fields that replace the search bar while Get
   * Directions is open: type in either to search places inline (the search
   * bar's own suggestion list renders under them), swap the ends with ⇅, and
   * reorder or remove stops in between. Tapping the map also fills the field
   * being edited.
   */
  import ChevronUp from "@lucide/svelte/icons/chevron-up";
  import ChevronDown from "@lucide/svelte/icons/chevron-down";
  import DesignIcon from "@ui/DesignIcon.svelte";
  import {
    directionsStore,
  } from "@lib/store.svelte";

  type Field = "origin" | "destination" | "stop";

  let {
    searching = false,
    onSearchFocus,
    onSearchBlur,
    onSearchInput,
    onDismissSearch,
  }: {
    /** The suggestion list is open for one of these fields. */
    searching?: boolean;
    onSearchFocus?: () => void;
    onSearchBlur?: () => void;
    /** Feed typed text to the shared place search. */
    onSearchInput?: (value: string) => void;
    /** Close the suggestion list without choosing. */
    onDismissSearch?: () => void;
  } = $props();

  const waypoints = $derived(directionsStore.waypoints);

  /** Field being typed in, and what has been typed. */
  let editing = $state<Field | null>(null);
  let draft = $state("");

  let destinationInput = $state<HTMLInputElement | null>(null);
  let stopInput = $state<HTMLInputElement | null>(null);

  const originLabel = $derived(directionsStore.origin?.label ?? "");
  const destinationLabel = $derived(directionsStore.destination?.label ?? "");

  function fieldValue(field: Field, label: string): string {
    return editing === field ? draft : label;
  }

  function startEditing(field: Field, event: FocusEvent) {
    if (field === "stop") directionsStore.beginAddStop();
    else directionsStore.beginPick(field);
    editing = field;
    draft = "";
    onSearchInput?.("");
    onSearchFocus?.();
    // Select so the first key replaces the shown label.
    (event.currentTarget as HTMLInputElement).select();
  }

  function inputProps(
    end: Field,
    value: string,
    armed: boolean,
    empty: string,
    name: string,
  ): HTMLInputAttributes {
    return {
      type: "text",
      role: "searchbox",
      autocomplete: "off",
      enterkeyhint: "search",
      "aria-label": name,
      "aria-controls": "search-suggestions",
      placeholder: armed ? "Search a place or tap the map" : empty,
      value: fieldValue(end, value),
      onfocus: (event) => startEditing(end, event),
      oninput: handleInput,
      onblur: handleBlur,
      onkeydown: handleKeydown,
    };
  }

  function handleInput(event: Event & { currentTarget: HTMLInputElement }) {
    draft = event.currentTarget.value;
    onSearchInput?.(draft);
  }

  function handleBlur() {
    // Keep `picking` armed so a map tap can still fill the field.
    editing = null;
    draft = "";
    onSearchBlur?.();
  }

  function handleKeydown(event: KeyboardEvent) {
    if (event.key === "Escape") dismissSearch();
  }

  function dismissSearch() {
    (document.activeElement as HTMLElement | null)?.blur();
    directionsStore.cancelPick();
    directionsStore.cancelAddStop();
    onDismissSearch?.();
  }

  // A pick from the list or the map lands: leave the field.
  $effect(() => {
    const armed = directionsStore.picking !== null || directionsStore.addingStop;
    if (!armed && editing) {
      (document.activeElement as HTMLElement | null)?.blur();
      editing = null;
      draft = "";
    }
  });

  // Opened with no destination ("Directions from here"): with a keyboard at
  // hand, type straight away. On a phone that would cover the quick choices.
  let autofocused = false;
  $effect(() => {
    const input = destinationInput;
    if (
      !autofocused &&
      input &&
      window.matchMedia("(hover: hover)").matches &&
      !directionsStore.destination &&
      directionsStore.picking === "destination"
    ) {
      autofocused = true;
      input.focus();
    }
  });

  // "Add stop" sits in the sheet below, so the new field takes focus itself.
  $effect(() => {
    if (directionsStore.addingStop) stopInput?.focus();
  });
</script>

{#snippet field(
  end: Field,
  label: string,
  value: string,
  icon: string,
  name: string,
)}
  {@const armed =
    end === "stop"
      ? directionsStore.addingStop
      : directionsStore.picking === end}
  <div class="row" class:armed role="listitem">
    <span class="icon" class:end={end !== "origin"}>
      <DesignIcon name={icon} />
    </span>
    {#if end === "destination"}
      <input bind:this={destinationInput} {...inputProps(end, value, armed, label, name)} />
    {:else if end === "stop"}
      <input bind:this={stopInput} {...inputProps(end, value, armed, label, name)} />
    {:else}
      <input {...inputProps(end, value, armed, label, name)} />
    {/if}
    {#if end === "stop"}
      <button
        type="button"
        class="tool"
        aria-label="Cancel adding a stop"
        onmousedown={(event) => event.preventDefault()}
        onclick={() => directionsStore.cancelAddStop()}
      >
        <DesignIcon name="close" size={18} />
      </button>
    {/if}
  </div>
{/snippet}

{#if directionsStore.active && !directionsStore.navigating && !directionsStore.pickingOnMap}
  <div class="directions-route-chips" class:is-searching={searching}>
    {#if searching}
      <button
        type="button"
        class="side-button"
        aria-label="Close search"
        onmousedown={(event) => event.preventDefault()}
        onclick={dismissSearch}
      >
        <DesignIcon name="back" size={22} />
      </button>
    {/if}

    <div class="places" role="list" aria-label="Directions stop sequence">
      {@render field(
        "origin",
        "Choose starting point",
        originLabel,
        "locate",
        "Starting point",
      )}
      {#each waypoints as stop, index (stop.label + index)}
        <div class="row" role="listitem">
          <span class="icon end"><DesignIcon name="pin" /></span>
          <span class="label">{stop.label}</span>
          <button
            type="button"
            class="tool"
            aria-label={`Move ${stop.label} up`}
            disabled={index === 0}
            onmousedown={(event) => event.preventDefault()}
            onclick={() => void directionsStore.moveWaypoint(index, index - 1)}
          >
            <ChevronUp size={18} aria-hidden="true" />
          </button>
          <button
            type="button"
            class="tool"
            aria-label={`Move ${stop.label} down`}
            disabled={index === waypoints.length - 1}
            onmousedown={(event) => event.preventDefault()}
            onclick={() => void directionsStore.moveWaypoint(index, index + 1)}
          >
            <ChevronDown size={18} aria-hidden="true" />
          </button>
          <button
            type="button"
            class="tool"
            aria-label={`Remove stop ${stop.label}`}
            onmousedown={(event) => event.preventDefault()}
            onclick={() => void directionsStore.removeWaypoint(index)}
          >
            <DesignIcon name="close" size={18} />
          </button>
        </div>
      {/each}
      {#if directionsStore.addingStop}
        {@render field("stop", "Add a stop", "", "plus", "Add a stop")}
      {/if}
      {@render field(
        "destination",
        "Choose where to go",
        destinationLabel,
        "pin",
        "Destination",
      )}
    </div>

    <div class="side">
      <button
        type="button"
        class="side-button"
        aria-label="Close directions"
        onmousedown={(event) => event.preventDefault()}
        onclick={() => directionsStore.close()}
      >
        <DesignIcon name="close" size={22} />
      </button>
      <button
        type="button"
        class="side-button"
        aria-label="Swap start and destination"
        disabled={!directionsStore.origin && !directionsStore.destination}
        onmousedown={(event) => event.preventDefault()}
        onclick={() => void directionsStore.swap()}
      >
        <DesignIcon name="swap" size={22} />
      </button>
    </div>
  </div>
{/if}

<style>
  .directions-route-chips {
    display: flex;
    align-items: center;
    gap: 0.625rem;
    box-sizing: border-box;
    width: 100%;
    padding: 0.375rem 0.875rem;
    border-radius: var(--radius-2xl);
    background: var(--theme-surface);
    box-shadow: var(--shadow-panel);
    pointer-events: auto;
  }

  .places {
    flex: 1;
    min-width: 0;
  }

  .row {
    display: flex;
    align-items: center;
    gap: 0.625rem;
    box-sizing: border-box;
    min-height: 2.75rem;
  }

  .row:not(:last-child) {
    border-bottom: 1px solid var(--theme-line);
  }

  /* The end being chosen: the next search pick or map tap fills it. */
  .row.armed {
    min-height: 3rem;
    margin-block: 0.125rem;
    padding-inline: 0.625rem;
    border: 2px solid var(--theme-focus);
    border-radius: var(--radius-xl);
  }

  .icon {
    display: inline-flex;
    flex-shrink: 0;
    color: var(--theme-accent-text);
  }

  input,
  .label {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    color: var(--theme-text);
    font-size: 0.875rem;
    font-weight: 600;
    line-height: 1.3;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  input {
    align-self: stretch;
    border: 0;
    outline: none;
    background: none;
  }

  input::placeholder {
    color: var(--theme-text-muted);
    font-weight: 400;
  }

  .tool,
  .side-button {
    display: inline-flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    width: 2.75rem;
    height: 2.75rem;
    border-radius: var(--radius-full);
    color: var(--theme-text);
    cursor: pointer;
  }

  .tool {
    width: 2rem;
    margin-inline: -0.25rem;
    color: var(--theme-text-muted);
  }

  .side {
    display: flex;
    flex-direction: column;
    /* 22px icons at the edge of the card; the rest is tap area. */
    margin-inline: -0.6875rem;
  }

  .tool:hover,
  .side-button:hover {
    background: var(--theme-soft);
  }

  .tool:focus-visible,
  .side-button:focus-visible {
    outline: 3px solid var(--theme-focus);
    outline-offset: -3px;
  }

  button:disabled {
    opacity: 0.4;
    cursor: default;
  }

  /* iOS zooms into any field under 16px. */
  @media (pointer: coarse) {
    input {
      font-size: 1rem;
    }
  }

  @media (min-width: 64rem) {
    .directions-route-chips {
      padding-inline: 1rem;
    }
  }
</style>
