import { directionsStore, locationStore } from "./store.svelte";

type Endpoint = Parameters<typeof directionsStore.open>[0];

/** Directions from where the student is, asking for that if it is not known. */
export function directionsTo(endpoint: Endpoint) {
  locationStore.requestLocation();
  const from = locationStore.coords;
  return directionsStore.open(
    endpoint,
    from ? { lat: from[1], lng: from[0], label: "Your location" } : null,
  );
}
