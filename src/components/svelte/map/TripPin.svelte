<script lang="ts">
  import PinGlyph from "./PinGlyph.svelte";
  import PinBalloon from "./PinBalloon.svelte";

  /** A stop on the trip, or its end: numbered once there is more than one. */
  type Props = { label: string; number?: number; last?: boolean };

  let { label, number, last = false }: Props = $props();
</script>

<div
  role="img"
  aria-label={last ? `Going to ${label}` : `Stop ${number}, ${label}`}
>
  <PinBalloon />
  <span class="mark">
    {#if number}{number}{:else}<PinGlyph name="landmark" size={28} />{/if}
  </span>
  <span class="label">{label}</span>
</div>

<style>
  div {
    position: relative;
    z-index: 86;
    pointer-events: none;
  }

  .mark {
    position: absolute;
    inset: 0 0 auto;
    display: flex;
    align-items: center;
    justify-content: center;
    height: 52px;
    color: var(--theme-on-pin-class);
    font-size: 1.25rem;
    font-weight: 700;
    line-height: 1;
  }

  .label {
    position: absolute;
    top: 100%;
    left: 50%;
    width: max-content;
    max-width: 8.125rem;
    color: var(--theme-text);
    font-size: 0.875rem;
    font-weight: 600;
    line-height: 1.3;
    text-align: center;
    -webkit-text-stroke: 3px var(--theme-pin-ring);
    paint-order: stroke fill;
    translate: -50% 0;
  }
</style>
