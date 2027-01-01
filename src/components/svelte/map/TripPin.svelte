<script lang="ts">
  import PinGlyph, { type PinGlyphName } from "./PinGlyph.svelte";
  import PinBalloon from "./PinBalloon.svelte";

  /** A stop on the trip, or its end: numbered once there is more than one. */
  type Props = {
    label: string;
    number?: number;
    last?: boolean;
    size?: "chosen" | "medium";
    glyph?: PinGlyphName;
    /** A spot rather than a place. */
    spot?: boolean;
    /** Set for a point that can be changed. */
    onclick?: () => void;
  };

  let { label, number, last = false, size = "chosen",
    glyph = "landmark", spot = false, onclick }: Props =
    $props();
</script>

<svelte:element
  this={onclick ? "button" : "div"}
  type={onclick ? "button" : undefined}
  role={onclick ? undefined : "img"}
  class={["pin", size]}
  aria-label={onclick
    ? ["Change point", number, label && `, ${label}`].filter(Boolean).join(" ").replace(" ,", ",")
    : last
      ? label
      : `Stop ${number}, ${label}`}
  {onclick}
>
  <PinBalloon {size} />
  <span class="mark">
    {#if number}{number}{:else if spot}<span class="spot"></span>{:else}<PinGlyph name={glyph} size={size === "medium" ? 20 : 28} />{/if}
  </span>
  <span class="label">{label}</span>
</svelte:element>

<style>
  .pin {
    position: relative;
    display: block;
    z-index: 86;
    pointer-events: none;
  }

  button.pin {
    cursor: pointer;
    pointer-events: auto;
  }

  button.pin:focus-visible {
    border-radius: 0.5rem;
    outline: 3px solid var(--theme-focus);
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

  .spot {
    width: 1rem;
    height: 1rem;
    border-radius: 50%;
    background: currentColor;
  }

  .medium .mark {
    height: 36px;
    font-size: 1rem;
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
