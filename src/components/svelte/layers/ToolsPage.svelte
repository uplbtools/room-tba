<script lang="ts">
  import {
    locationStore,
    mapToolsStore,
    mapViewStore,
    measureRouteStore,
    travelTimeStore,
  } from "@lib/store.svelte";
  import { debugMode } from "@lib/debug-flag";
  import DesignIcon from "@ui/DesignIcon.svelte";
  import Button from "@ui/ui/Button.svelte";
  import Row from "@ui/ui/Row.svelte";

  function openWalkingTime() {
    travelTimeStore.enable();
    const coords = locationStore.coords;
    if (coords && !travelTimeStore.origin) {
      travelTimeStore.setOrigin(coords[1], coords[0], "Your location");
    }
    mapToolsStore.show("walking");
  }

  function openMeasure() {
    measureRouteStore.enable();
    mapToolsStore.show("measure");
  }

  const tools = $derived([
    {
      title: "Walking time",
      detail: "See what you can reach in 5, 10 or 15 minutes",
      icon: "walk",
      on: false,
      onclick: openWalkingTime,
    },
    {
      title: "Measure a route",
      detail: "Add up the distance and time between points",
      icon: "ruler",
      on: false,
      onclick: openMeasure,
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
