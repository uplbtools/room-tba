<script lang="ts">
  import { isStudentOrganization } from "@constants/org-categories";
  import { isLandmarkPlaceCategory } from "@constants/place-categories";
  import { formatDuration } from "@lib/campus-route";
  import { openCampusBrowse, type CampusBrowseTab } from "@lib/browse-campus";
  import { getAppData } from "@lib/context";
  import { campusSpots, nearestSpots, type Spot } from "@lib/nearby";
  import { locationStore, queryStore, sidePanelStore } from "@lib/store.svelte";
  import { walkSecondsToEach } from "@lib/travel-graph/walk-time";
  import DesignIcon from "@ui/DesignIcon.svelte";
  import PanelHeader from "@ui/ui/PanelHeader.svelte";
  import PhotoCard from "@ui/ui/PhotoCard.svelte";
  import PhotoRow from "@ui/ui/PhotoRow.svelte";

  type Props = { onopen: (spot: Spot) => void; onclose: () => void };

  let { onopen, onclose }: Props = $props();

  const appData = getAppData();
  const data = $derived(appData());
  const spots = $derived(campusSpots(data));
  const landmarks = $derived(
    spots
      .filter((spot) => spot.category === "place")
      // The ones with a photo first, so the row is worth looking at.
      .sort((a, b) => Number(!a.image) - Number(!b.image)),
  );

  const categories = $derived.by(
    (): { tab: CampusBrowseTab; label: string; icon: string; count?: number }[] => [
      {
        tab: "buildings",
        label: "Buildings",
        icon: "building",
        count: data.buildings?.length,
      },
      { tab: "dorms", label: "Dorms", icon: "dorm", count: data.dorms?.length },
      {
        tab: "services",
        label: "Food",
        icon: "store",
        count: data.places && data.places.length - landmarkTotal,
      },
      {
        tab: "landmarks",
        label: "Landmarks",
        icon: "landmark",
        count: data.places ? landmarkTotal : undefined,
      },
      {
        tab: "offices",
        label: "Offices",
        icon: "office",
        count: data.organizations?.filter(
          (row) => !isStudentOrganization(row.category),
        ).length,
      },
      { tab: "colleges", label: "Colleges", icon: "class" },
    ],
  );
  const landmarkTotal = $derived(
    data.places?.filter((row) => isLandmarkPlaceCategory(row.category))
      .length ?? 0,
  );

  // Only with a location already on hand: opening Explore never asks for one.
  const near = $derived.by(() => {
    const coords = locationStore.coords;
    return coords
      ? nearestSpots(spots, { lat: coords[1], lon: coords[0] }, 8)
      : [];
  });
  let walks = $state<(number | null)[]>([]);
  $effect(() => {
    const from = locationStore.coords;
    const targets = near.map((spot): [number, number] => [spot.lon, spot.lat]);
    walks = [];
    if (!from || targets.length === 0) return;
    let stale = false;
    walkSecondsToEach(from, targets)
      .then((value) => {
        if (!stale) walks = value;
      })
      .catch(() => {});
    return () => {
      stale = true;
    };
  });
</script>

<div class="explore">
  <PanelHeader
    title="Explore campus"
    detail="See what’s around, no class needed"
    {onclose}
  />
  <div class="categories">
    {#each categories as item (item.tab)}
      <button
        type="button"
        onclick={() => openCampusBrowse(queryStore, sidePanelStore, item.tab)}
      >
        <span class={["icon", item.tab]}>
          <DesignIcon name={item.icon} size={22} />
        </span>
        {item.count ? `${item.label}, ${item.count}` : item.label}
      </button>
    {/each}
  </div>
  {#if near.length > 0}
    <PhotoRow title="Near you" peekEnd>
      {#each near as spot, i (`${spot.category}:${spot.name}`)}
        {@const walk = walks[i]}
        <PhotoCard
          title={spot.name}
          detail={walk == null ? spot.kind : `${formatDuration(walk)} walk`}
          image={spot.image}
          icon={spot.icon}
          onclick={() => onopen(spot)}
        />
      {/each}
    </PhotoRow>
  {/if}
  {#if landmarks.length > 0}
    <PhotoRow title="Places to see" peekEnd={near.length === 0}>
      {#each landmarks.slice(0, 8) as spot (spot.name)}
        <PhotoCard
          title={spot.name}
          detail={spot.kind}
          image={spot.image}
          icon={spot.icon}
          onclick={() => onopen(spot)}
        />
      {/each}
    </PhotoRow>
  {/if}
</div>

<style>
  .explore {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    min-width: 0;
  }

  .categories {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 0.5rem;
  }

  .categories button {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.25rem;
    box-sizing: border-box;
    min-height: 4rem;
    padding: 0.5rem 0.25rem;
    border: 1px solid var(--theme-line);
    border-radius: var(--radius-xl);
    font-size: 0.75rem;
    font-weight: 600;
    line-height: 1.3;
    cursor: pointer;
  }

  .categories button:hover {
    background: var(--theme-soft);
  }

  .categories button:focus-visible {
    outline: 3px solid var(--theme-focus);
  }

  .icon {
    display: inline-flex;
    color: var(--theme-text-muted);
  }

  .buildings,
  .colleges {
    color: var(--theme-accent-text);
  }

  .dorms {
    color: var(--theme-green-text);
  }

  @media (min-width: 64rem) {
    .explore {
      gap: 0.875rem;
    }
  }
</style>
