<script lang="ts">
  import type { Snippet } from "svelte";
  import "./map-chrome.css";

  type Props = {
    ariaExpanded: boolean;
    ariaControls?: string;
    ariaLabel: string;
    /** Something it controls is on. */
    on?: boolean;
    onclick: () => void;
    children?: Snippet;
  };

  let { ariaExpanded, ariaControls, ariaLabel, on = false, onclick, children }: Props =
    $props();
</script>

<button
  type="button"
  class="map-chrome-fab-trigger"
  class:on
  aria-label={ariaLabel}
  aria-expanded={ariaExpanded}
  aria-controls={ariaControls}
  {onclick}
>
  {@render children?.()}
</button>
