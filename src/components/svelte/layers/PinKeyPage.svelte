<script lang="ts">
  import PinGlyph, { type PinGlyphName } from "@ui/map/PinGlyph.svelte";

  const pins: { label: string; glyph: PinGlyphName; tone: string }[] = [
    { label: "Class building", glyph: "school", tone: "class" },
    { label: "Dorm", glyph: "dorm", tone: "dorm" },
    { label: "Food or store", glyph: "establishment", tone: "place" },
    { label: "Landmark", glyph: "landmark", tone: "place" },
    { label: "Office", glyph: "office", tone: "place" },
    { label: "Event", glyph: "event", tone: "event" },
  ];
</script>

<ul>
  {#each pins as pin (pin.label)}
    <li>
      <span class="mark">
        <span class="pin {pin.tone}"><PinGlyph name={pin.glyph} size={17} /></span>
      </span>
      {pin.label}
    </li>
  {/each}
  <li>
    <span class="mark">
      <span class="pin class">
        <PinGlyph name="school" size={17} /><span class="count">3</span>
      </span>
    </span>
    Places close together. Tap to split.
  </li>
  <li>
    <span class="mark"><span class="dot"></span></span>
    Other places. Zoom in to see them.
  </li>
  <li>
    <span class="mark"><span class="you"></span></span>
    You
  </li>
</ul>

<style>
  ul {
    display: grid;
    gap: 0.5rem;
  }

  li {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    line-height: 1.4;
  }

  .mark {
    display: grid;
    flex: none;
    place-items: center;
    width: 2.125rem;
    height: 2rem;
  }

  .count {
    position: absolute;
    top: -9px;
    left: 16px;
    box-sizing: border-box;
    min-width: 18px;
    padding-inline: 5px;
    border-radius: 9px;
    background: var(--theme-surface);
    box-shadow: 0 1px 2px rgb(26 13 13 / 0.3);
    color: var(--theme-accent-text);
    font-size: 0.75rem;
    font-weight: 600;
    line-height: 1rem;
    text-align: center;
  }

  .pin {
    position: relative;
    display: grid;
    place-items: center;
    width: 1.625rem;
    height: 1.625rem;
    border-radius: 50%;
    background: linear-gradient(rgb(255 255 255 / 0.16), rgb(0 0 0 / 0.14))
      var(--theme-pin-class);
    box-shadow:
      0 0 0 1.5px var(--theme-pin-ring),
      0 1px 4px 1.5px rgb(26 13 13 / 0.28);
    color: var(--theme-on-pin-class);
  }

  .dorm,
  .place,
  .event {
    color: var(--theme-on-pin);
  }

  .dorm {
    background-color: var(--theme-pin-dorm);
  }

  .place {
    background-color: var(--theme-pin-place);
  }

  .event {
    background-color: var(--theme-pin-event);
  }

  .dot {
    width: 0.6875rem;
    height: 0.6875rem;
    border-radius: 50%;
    background: var(--theme-pin-class);
    box-shadow:
      0 0 0 1.5px var(--theme-pin-ring),
      0 1px 3px 1.5px rgb(26 13 13 / 0.22);
  }

  .you {
    width: 0.875rem;
    height: 0.875rem;
    border-radius: 50%;
    background: var(--theme-you);
    box-shadow:
      0 0 0 3px #fff,
      0 0 0 9px color-mix(in srgb, var(--theme-you) 24%, transparent);
  }
</style>
