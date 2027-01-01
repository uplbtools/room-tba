<script lang="ts">
  import { adminAuthStore, mapToolsStore } from "@lib/store.svelte";
  import DesignIcon from "@ui/DesignIcon.svelte";
  import Button from "@ui/ui/Button.svelte";
  import Notice from "@ui/ui/Notice.svelte";
  import PanelHeader from "@ui/ui/PanelHeader.svelte";
  import Row from "@ui/ui/Row.svelte";

  /** A suggestion is in: what happens to it next. */
  let { onclose }: { onclose: () => void } = $props();
</script>

<PanelHeader title="Thanks, we got it" {onclose} />
<Notice
  icon="check"
  title="Waiting for review"
  detail="An editor will check it before it shows up for everyone."
/>
{#if !adminAuthStore.isLoggedIn}
  <ul>
    <Row
      title="Want credit for it?"
      detail="Sign in to keep your suggestions together"
    >
      {#snippet icon()}<DesignIcon name="star" size={22} />{/snippet}
      {#snippet trailing()}
        <Button
          kind="soft"
          size="small"
          onclick={() => adminAuthStore.openLogin()}
        >
          Sign in
        </Button>
      {/snippet}
    </Row>
  </ul>
{/if}
<div class="pair">
  <Button onclick={onclose}>Done</Button>
  <Button
    kind="secondary"
    onclick={() => mapToolsStore.show("suggestions")}
  >
    My suggestions
  </Button>
</div>

<style>
  .pair {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.5rem;
  }
</style>
