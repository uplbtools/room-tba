<script lang="ts">
  import {
    mapToolsStore,
    mapViewStore,
    measureRouteStore,
    toastStore,
    travelTimeStore,
  } from "@lib/store.svelte";
  import { debugMode } from "@lib/debug-flag";
  import DesignIcon from "@ui/DesignIcon.svelte";
  import Button from "@ui/ui/Button.svelte";
  import Row from "@ui/ui/Row.svelte";

  // Both tools hand the map back, so the next tap lands on it.
  function toggleWalkingTime() {
    travelTimeStore.toggle();
    if (travelTimeStore.active) mapToolsStore.close();
  }

  function toggleMeasure() {
    // Walking time beside measuring is fine once its start point is set. One
    // still waiting for that tap would swallow the first point.
    const pickingStart = travelTimeStore.active && !travelTimeStore.origin;
    measureRouteStore.toggle();
    if (!measureRouteStore.active) return;
    if (pickingStart) {
      travelTimeStore.disable();
      toastStore.show("Walking time turned off while measuring");
    }
    mapToolsStore.close();
  }

  const tools = $derived([
    {
      title: "Walking time",
      detail: "See what you can reach in 5, 10 or 15 minutes",
      icon: "walk",
      on: travelTimeStore.active,
      onclick: toggleWalkingTime,
    },
    {
      title: "Measure a route",
      detail: "Add up the distance and time between points",
      icon: "ruler",
      on: measureRouteStore.active,
      onclick: toggleMeasure,
    },
    {
      title: "Turn and tilt",
      detail: "Use buttons to move the map’s view",
      icon: "compass",
      on: false,
      onclick: () => mapToolsStore.show("camera"),
    },
    ...(debugMode
      ? [
          {
            title: "Camera details",
            detail: "Live zoom, tilt, turn and center",
            icon: "info",
            on: mapViewStore.cameraDebug,
            onclick: mapViewStore.toggleCameraDebug,
          },
        ]
      : []),
  ]);
</script>

<ul>
  {#each tools as tool (tool.title)}
    <Row title={tool.title} detail={tool.detail}>
      {#snippet icon()}<DesignIcon name={tool.icon} size={22} />{/snippet}
      {#snippet trailing()}
        <Button
          kind="soft"
          size="small"
          aria-label={tool.on ? `Turn off ${tool.title}` : `Open ${tool.title}`}
          onclick={tool.onclick}
        >
          {tool.on ? "Turn off" : "Open"}
        </Button>
      {/snippet}
    </Row>
  {/each}
</ul>
