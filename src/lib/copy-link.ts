import { toastStore } from "./store.svelte";

export async function copyLink(url: string) {
  try {
    await navigator.clipboard.writeText(url);
    toastStore.show("Link copied.", "success");
  } catch {
    toastStore.show("Couldn’t copy the link.", "error");
  }
}
