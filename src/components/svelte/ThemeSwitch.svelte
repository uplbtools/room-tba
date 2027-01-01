<script lang="ts">
  import Monitor from "@lucide/svelte/icons/monitor";
  import Moon from "@lucide/svelte/icons/moon";
  import Sun from "@lucide/svelte/icons/sun";
  import type { Component } from "svelte";
  import {
    onThemeChange,
    readThemePreference,
    setThemePreference,
    type ThemePreference,
  } from "@lib/theme";
  import "./map-chrome/map-chrome.css";

  /** The System / Light / Dark row in the You menu. */
  type Props = {
    /** id of the visible label for the group. */
    labelledBy?: string;
  };

  let { labelledBy }: Props = $props();

  const OPTIONS: { value: ThemePreference; label: string; icon: Component }[] =
    [
      { value: "system", label: "System", icon: Monitor },
      { value: "light", label: "Light", icon: Sun },
      { value: "dark", label: "Dark", icon: Moon },
    ];

  let preference = $state<ThemePreference>(readThemePreference());

  // Another tab or the OS can change the theme while this one is mounted.
  $effect(() =>
    onThemeChange(() => {
      preference = readThemePreference();
    }),
  );

  function choose(value: ThemePreference) {
    preference = value;
    setThemePreference(value);
  }
</script>

<div
  class="theme-switch"
  role="group"
  aria-labelledby={labelledBy}
  aria-label={labelledBy ? undefined : "Theme"}
>
  {#each OPTIONS as option (option.value)}
    {@const Icon = option.icon}
    <button
      type="button"
      class="map-chrome-chip theme-switch__option"
      class:map-chrome-chip--toggle-active={preference === option.value}
      aria-pressed={preference === option.value}
      onclick={() => choose(option.value)}
    >
      <Icon size={13} aria-hidden="true" />
      {option.label}
    </button>
  {/each}
</div>

<style>
  .theme-switch {
    display: inline-flex;
    flex-wrap: wrap;
    gap: 0.25rem;
  }

  /* Chip height is 28px for density elsewhere; a theme row is a primary
     control, so give it a finger-sized target. */
  .theme-switch__option {
    min-height: 2rem;
    height: 2rem;
    gap: 0.3rem;
  }
</style>
