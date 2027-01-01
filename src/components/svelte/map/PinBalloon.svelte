<script lang="ts">
  /** The chosen place's pin: a balloon whose tip marks the spot. */
  type Props = { size?: "chosen" | "medium" };

  let { size = "chosen" }: Props = $props();

  const PATH =
    "M 26.0 61 C 24.6 61 23.6 59.7 22.6 57.7 C 21.0 54.5 19.0 52.0 16.0 50 C 10.4 47.6 5.8 43.5 3.0 38.2 C 0.2 32.9 -0.6 26.7 0.5 20.9 C 1.6 15.0 4.8 9.7 9.5 5.8 C 14.1 2.0 19.9 0 26.0 0 C 32.0 0 37.8 2.0 42.4 5.8 C 47.1 9.7 50.3 15.0 51.4 20.9 C 52.6 26.7 51.7 32.9 48.9 38.2 C 46.1 43.5 41.5 47.6 36.0 50 C 33.0 52.0 31.0 54.5 29.4 57.7 C 28.4 59.7 27.4 61 26.0 61 Z";
  const id = $props.id();
</script>

<svg class={size} viewBox="0 0 52 61" aria-hidden="true">
  <path d={PATH} />
  <path fill={`url(#${id})`} d={PATH} />
  <defs>
    <linearGradient {id} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fff" stop-opacity="0.16" />
      <stop offset="1" stop-color="#000" stop-opacity="0.14" />
    </linearGradient>
  </defs>
</svg>

<style>
  svg {
    display: block;
    width: 52px;
    height: 61px;
    max-width: none;
    overflow: visible;
    filter: drop-shadow(0 3px 4px rgb(26 13 13 / 0.28));
  }

  .medium {
    width: 36px;
    height: 42px;
  }

  path:first-child {
    fill: var(--pin, var(--theme-pin-class));
    stroke: var(--theme-pin-ring);
    stroke-width: 6px;
    paint-order: stroke;
  }
</style>
