<script lang="ts">
  import PinBalloon from "./PinBalloon.svelte";
  import Move from "@lucide/svelte/icons/move";
  import type { Snippet } from "svelte";

  type EntityPinTone =
    | "building"
    | "dorm"
    | "privateDorm"
    | "organization"
    | "office"
    | "landmark"
    | "establishment"
    | "stop";
  type EntityPinSaveState = "idle" | "saving" | "saved" | "failed";

  type Props = {
    active?: boolean;
    children: Snippet;
    /** Size of the chosen pin; medium where several stand at once. */
    balloon?: "chosen" | "medium";
    /** A route's own color, for its stops. */
    color?: string;
    /** Said instead of the name, where the name alone is not enough. */
    ariaLabel?: string;
    editable?: boolean;
    editing?: boolean;
    dimmed?: boolean;
    eventLinked?: boolean;
    hovered?: boolean;
    label: string;
    labelVisible?: boolean;
    /** Hosts one of the user's planner classes, with "My classes" on: drawn
     * like the chosen pin, its name always shown. */
    myClass?: boolean;
    onclick?: (event: MouseEvent | KeyboardEvent) => void;
    /** Hide inline pin label while the shared EntityHoverPreview is shown for this pin. */
    previewSuppressed?: boolean;
    onpointerenter?: (event: PointerEvent) => void;
    onpointerleave?: (event: PointerEvent) => void;
    saveState?: EntityPinSaveState;
    /** Paid placement at the sponsor's real location (docs/ad-policy.md);
     * gold ring + always-visible "Sponsored" label. */
    sponsored?: boolean;
    /** In the user's Saved places: small gold star on the pin's shoulder. */
    starred?: boolean;
    tone?: EntityPinTone;
    /** Read mode: hover detail comes from EntityHoverPreview, not the pin label. */
    useCentralHoverPreview?: boolean;
  };

  let {
    active = false,
    balloon = "chosen",
    children,
    color,
    ariaLabel,
    editable = false,
    editing = false,
    dimmed = false,
    eventLinked = false,
    hovered = false,
    label,
    labelVisible = false,
    myClass = false,
    onclick,
    previewSuppressed = false,
    onpointerenter,
    onpointerleave,
    saveState = "idle",
    sponsored = false,
    starred = false,
    tone = "building",
    useCentralHoverPreview = false,
  }: Props = $props();

  const chosen = $derived(active || myClass);
  const showPinLabel = $derived(
    (labelVisible || active || sponsored || myClass) && !previewSuppressed,
  );

  const statusLabel = $derived(
    saveState === "saving"
      ? "Saving"
      : saveState === "saved"
        ? "Saved"
        : saveState === "failed"
          ? "Failed"
          : null,
  );

  const showDragAffordance = $derived(
    editable && (hovered || editing || active || saveState !== "idle"),
  );
  const showExpandedPin = $derived(editable && showDragAffordance);

  function handleKeydown(event: KeyboardEvent) {
    if (!onclick || (event.key !== "Enter" && event.key !== " ")) return;
    event.preventDefault();
    onclick(event);
  }
</script>

<div
  class="map-entity-pin"
  class:active={chosen}
  class:medium={balloon === "medium"}
  class:building={tone === "building"}
  class:dorm={tone === "dorm"}
  class:private={tone === "privateDorm"}
  class:organization={tone === "organization"}
  class:office={tone === "office"}
  class:landmark={tone === "landmark"}
  class:establishment={tone === "establishment"}
  class:stop={tone === "stop"}
  style:--pin={color}
  class:central-hover-preview={useCentralHoverPreview}
  class:editable={showExpandedPin}
  class:editing
  class:dimmed
  class:event-linked={eventLinked}
  class:hovered
  class:preview-suppressed={previewSuppressed}
  class:saving={saveState === "saving"}
  class:saved={saveState === "saved"}
  class:failed={saveState === "failed"}
  class:sponsored
  class:my-class={myClass}
  aria-label={[
    ariaLabel ?? label,
    starred && "saved",
    myClass && "your class",
    sponsored && "sponsored",
  ]
    .filter(Boolean)
    .join(", ")}
  role={onclick ? "button" : undefined}
  tabindex={onclick ? 0 : undefined}
  {onclick}
  onkeydown={handleKeydown}
  {onpointerenter}
  {onpointerleave}
>
  {#if chosen}
    <!-- The chosen place: a balloon whose tip marks the spot. -->
    <span class="pin-balloon"><PinBalloon size={balloon} /></span>
  {/if}
  <span class="pin-icon" aria-hidden="true">
    {@render children()}
  </span>
  {#if starred}
    <span class="pin-star" aria-hidden="true">
      <svg viewBox="0 0 24 24" width="9" height="9">
        <path
          fill="currentColor"
          d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5-4.8-4.6 6.6-.9z"
        />
      </svg>
    </span>
  {/if}
  {#if showDragAffordance}
    <span class="drag-handle" aria-hidden="true">
      <Move size={13} />
    </span>
  {/if}
  <div
    class="pin-label"
    class:active={showPinLabel}
    class:persistent={showPinLabel}
    aria-hidden="true"
  >
    {label}
    {#if sponsored}
      <span class="pin-status pin-sponsored">Sponsored</span>
    {/if}
    {#if statusLabel}
      <span class="pin-status">{statusLabel}</span>
    {/if}
  </div>
</div>

<style>
  /* With 3D terrain on, MapLibre fades a marker to 0.2 (inline style) when
     its DEM depth test says a hill covers it. Close in and tilted that test
     misfires on campus, so pins seemed to vanish at high zoom. Place pins
     stay solid, like Google Maps. */
  :global(.maplibregl-marker.maplibregl-marker-covered:has(.map-entity-pin)) {
    /* biome-ignore lint/complexity/noImportantStyles: beats MapLibre's inline opacity */
    opacity: 1 !important;
  }

  .map-entity-pin {
    --pin: var(--theme-pin-class);
    --on-pin: var(--theme-on-pin-class);
    --pin-label-color: var(--theme-accent-text);
    --pin-halo: var(--theme-pin-ring);
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    min-width: 1.625rem;
    height: 1.625rem;
    border-radius: 50%;
    background: linear-gradient(rgb(255 255 255 / 0.16), rgb(0 0 0 / 0.14))
      var(--pin);
    box-shadow:
      0 0 0 1.5px var(--theme-pin-ring),
      0 1px 4px 1.5px rgb(26 13 13 / 0.28);
    color: var(--on-pin);
    cursor: pointer;
    line-height: 0;
    transition: transform 0.2s;
  }

  .map-entity-pin:focus-visible {
    outline: 3px solid var(--theme-focus);
    outline-offset: 2px;
  }

  .map-entity-pin.dorm,
  .map-entity-pin.private {
    --pin: var(--theme-pin-dorm);
    --on-pin: var(--theme-on-pin);
    --pin-label-color: var(--theme-green-text);
  }

  .map-entity-pin.organization,
  .map-entity-pin.office,
  .map-entity-pin.landmark,
  .map-entity-pin.establishment {
    --pin: var(--theme-pin-place);
    --on-pin: var(--theme-on-pin);
    --pin-label-color: var(--theme-text);
  }

  /* No room for its name, or "My classes" is on: a quiet dot until zoomed in
     or pointed at. The box stays 26px: that is what the label pass measures
     and fingers hit. */
  :global(.others-as-dots) .map-entity-pin:not(.active, :hover) .pin-label {
    visibility: hidden;
  }

  /* Set by Map.svelte when this pin stands for others around it. */
  .map-entity-pin:global([data-count])::after {
    content: attr(data-count);
    position: absolute;
    top: -9px;
    left: 16px;
    z-index: 1;
    box-sizing: border-box;
    min-width: 18px;
    padding-inline: 5px;
    border-radius: 9px;
    background: var(--theme-surface);
    box-shadow: 0 1px 2px rgb(26 13 13 / 0.3);
    color: var(--pin-label-color);
    font-size: 0.75rem;
    font-weight: 600;
    line-height: 1rem;
    text-align: center;
  }

  .map-entity-pin:global(.in-group) {
    visibility: hidden;
  }

  /* MapLibre's own wrapper would still catch the tap meant for the count. */
  :global(.maplibregl-marker:has(.in-group)) {
    pointer-events: none;
  }

  /* Walking time and measuring bring pins of their own. */
  :global(.tool-open) .map-entity-pin {
    display: none;
  }

  .map-entity-pin:is(
      :has(:global(.pin-label--collided)),
      :global(.others-as-dots) *
    ):not(
      :hover,
      :focus-visible,
      .active,
      .editable,
      .sponsored,
      .event-linked,
      :global([data-count])
    ) {
    background: none;
    box-shadow: none;

    &::after {
      content: "";
      width: 0.6875rem;
      height: 0.6875rem;
      border-radius: 50%;
      background: var(--pin);
      box-shadow:
        0 0 0 1.5px var(--theme-pin-ring),
        0 1px 3px 1.5px rgb(26 13 13 / 0.22);
    }

    .pin-icon,
    .pin-star {
      display: none;
    }
  }

  /* A stop sits on its line, so it is a ring, not a badge. */
  .map-entity-pin.stop {
    --on-pin: #fff;
    --pin-label-color: var(--theme-text);
  }

  .map-entity-pin.stop:not(.active) {
    background: none;
    box-shadow: none;

    &::after {
      content: "";
      box-sizing: border-box;
      width: 0.875rem;
      height: 0.875rem;
      border: 3px solid var(--pin);
      border-radius: 50%;
      background: #fff;
      box-shadow: none;
    }

    .pin-icon {
      display: none;
    }
  }

  .map-entity-pin.active {
    z-index: 85;
    background: none;
    box-shadow: none;
  }

  /* Balloon tip (y 61 of 76 with the 6px margin) on the place itself. */
  .pin-balloon {
    position: absolute;
    bottom: 50%;
    left: 50%;
    translate: -50% 0;
  }

  .map-entity-pin.active .pin-icon {
    position: absolute;
    bottom: calc(50% + 19px);
  }

  .map-entity-pin.active .pin-icon :global(svg) {
    width: 2rem;
    height: 2rem;
  }

  .map-entity-pin.active.medium .pin-icon {
    bottom: calc(50% + 14px);
  }

  .map-entity-pin.active.medium .pin-icon :global(svg) {
    width: 1.25rem;
    height: 1.25rem;
  }

  .map-entity-pin.active .pin-star {
    top: -3.5rem;
    right: -1rem;
  }

  .map-entity-pin.editable {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    border-radius: 999px;
    padding-inline: 0.25rem;
    cursor: grab;
    touch-action: none;
  }

  .map-entity-pin.hovered {
    z-index: 82;
    transform: scale(1.08);
    box-shadow:
      0 0 0 0.2rem rgba(255, 255, 255, 0.9),
      0 4px 0.75rem rgba(0, 0, 0, 0.28);
  }

  .map-entity-pin.editing {
    z-index: 92;
    cursor: grabbing;
    transform: scale(1.14);
  }

  .map-entity-pin.saving {
    outline: 0.16rem solid hsl(45, 94%, 47%);
    outline-offset: 0.15rem;
  }

  .map-entity-pin.saved {
    outline: 0.16rem solid hsl(145, 63%, 42%);
    outline-offset: 0.15rem;
  }

  .map-entity-pin.failed {
    outline: 0.16rem solid hsl(0, 72%, 51%);
    outline-offset: 0.15rem;
  }

  .map-entity-pin.dimmed {
    opacity: 0.32;
    filter: grayscale(0.35);
  }

  .map-entity-pin.dimmed .pin-label {
    opacity: 0;
  }

  .map-entity-pin.dimmed:hover,
  .map-entity-pin.dimmed.active {
    opacity: 0.55;
  }

  .map-entity-pin.dimmed:not(.central-hover-preview):hover .pin-label,
  .map-entity-pin.dimmed.active .pin-label.persistent {
    opacity: 1;
  }

  .map-entity-pin.preview-suppressed .pin-label {
    opacity: 0;
  }

  .map-entity-pin.event-linked {
    box-shadow:
      0 0 0 0.22rem rgba(250, 204, 21, 0.8),
      0 2px 0.25rem rgba(0, 0, 0, 0.3);
  }

  /* Static gold ring — calm, no animation (editor UX rules). Elevated so
     neighboring pins don't bury the paid placement; active (85) still wins. */
  .map-entity-pin.sponsored {
    z-index: 84;
    box-shadow:
      0 0 0 0.22rem hsl(42, 65%, 52%),
      0 2px 0.25rem rgba(0, 0, 0, 0.3);
  }

  .pin-sponsored {
    text-transform: uppercase;
    letter-spacing: 0.06em;
    font-size: 0.625rem;
    color: hsl(42, 65%, 32%);
  }

  .map-entity-pin.dimmed.event-linked {
    opacity: 1;
    filter: none;
  }

  .drag-handle {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    line-height: 1;
    opacity: 0.92;
    pointer-events: none;
  }

  .pin-icon {
    display: inline-flex;
    line-height: 0;
  }

  .pin-star {
    position: absolute;
    top: -0.375rem;
    right: -0.375rem;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 0.875rem;
    height: 0.875rem;
    border: 1.5px solid white;
    border-radius: 50%;
    background: hsl(42, 90%, 48%);
    color: white;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.3);
    pointer-events: none;
  }

  /* Place name beside the pin, Google Maps style: tinted text on a halo
     rather than a card, so a map full of names stays readable. Right of the
     pin by default; Map.svelte's collision pass moves it to the left, below
     or above (pin-label--*) when the right side is taken. */
  .pin-label {
    position: absolute;
    top: 50%;
    left: calc(100% + 0.375rem);
    z-index: 1;
    width: max-content;
    max-width: 6.125rem;
    color: var(--pin-label-color);
    font-size: 0.75rem;
    font-weight: 600;
    line-height: 1.3;
    opacity: 0;
    pointer-events: none;
    /* A 3px outline drawn behind the letters. */
    -webkit-text-stroke: 3px var(--pin-halo);
    paint-order: stroke fill;
    transition: opacity 0.2s;
    translate: 0 -50%;
  }

  .pin-label:global(.pin-label--left) {
    left: auto;
    right: calc(100% + 0.375rem);
    text-align: right;
  }

  .pin-label:global(.pin-label--bottom),
  .pin-label:global(.pin-label--top) {
    left: 50%;
    text-align: center;
    translate: -50% 0;
  }

  .pin-label:global(.pin-label--bottom) {
    top: calc(100% + 0.25rem);
  }

  .pin-label:global(.pin-label--top) {
    top: auto;
    bottom: calc(100% + 0.25rem);
  }

  /* The selected place keeps its name under the balloon's tip. */
  .map-entity-pin.active .pin-label {
    top: calc(50% + 0.375rem);
    right: auto;
    bottom: auto;
    left: 50%;
    max-width: 8.125rem;
    color: var(--theme-text);
    font-size: 0.875rem;
    text-align: center;
    translate: -50% 0;
  }

  /* Set by Map.svelte's label declutter pass; hover still reveals it. */
  .map-entity-pin:not(:hover, .active) .pin-label:global(.pin-label--collided) {
    visibility: hidden;
  }

  .map-entity-pin:not(.preview-suppressed):hover .pin-label,
  .map-entity-pin .pin-label.active,
  .map-entity-pin .pin-label.persistent {
    opacity: 1;
  }

  .pin-status {
    display: block;
    font-size: 0.6875rem;
    opacity: 0.85;
  }
</style>
