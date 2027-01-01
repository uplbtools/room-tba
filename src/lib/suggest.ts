import type { SuggestTarget } from "@lib/quick-suggest";
import { contributeStore, mapToolsStore } from "@lib/store.svelte";

/** Ask one thing about the place that is open. */
export function suggest(target: SuggestTarget) {
  contributeStore.target = target;
  contributeStore.fromHub = false;
  mapToolsStore.show("suggest");
}
