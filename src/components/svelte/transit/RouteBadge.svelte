<script lang="ts">
  import type { JeepneyRoute } from "@constants/jeepney-routes";
  import { routeDisplay } from "@lib/transit-display";
  import DesignIcon from "@ui/DesignIcon.svelte";

  type Props = {
    route: JeepneyRoute;
    /** Also show the line it has on the map. */
    line?: boolean;
  };

  let { route, line = false }: Props = $props();

  const look = $derived(routeDisplay(route));
  const DASHES = {
    solid: undefined,
    dashed: "10 7",
    dotted: "0.1 7.5",
    "dash-dot": "8 7 0.1 7",
  };
</script>

<span style:--route={look.color} aria-hidden="true">
  <span class="tile"><DesignIcon name="jeepney" /></span>
  {#if line}
    <svg viewBox="0 0 36 4">
      <path d="M2 2h32" stroke-dasharray={DASHES[look.line]} />
    </svg>
  {/if}
</span>

<style>
  span {
    flex: none;
  }

  .tile {
    display: grid;
    place-items: center;
    width: 2.25rem;
    height: 2.25rem;
    border-radius: 0.5rem;
    background: var(--route);
    color: #fff;
  }

  /* Half behind the tile, like a road it runs on. */
  svg {
    display: block;
    width: 2.25rem;
    height: 0.25rem;
    overflow: visible;
  }

  path {
    fill: none;
    stroke: var(--route);
    stroke-width: 4;
    stroke-linecap: round;
  }
</style>
