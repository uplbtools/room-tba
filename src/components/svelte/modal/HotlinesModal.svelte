<script lang="ts">
  import HotlineList from "@ui/HotlineList.svelte";
  import ModalHeader from "./ModalHeader.svelte";
</script>

<section>
  <ModalHeader
    id="hotlines-modal-title"
    title="Emergency hotlines"
    description="These numbers work even when you’re offline"
  />
  <div class="map-chrome-scroll">
    <HotlineList />
  </div>
</section>

<style>
  section {
    display: flex;
    flex-direction: column;
    min-height: 0;
  }

  div {
    display: grid;
    gap: 0.75rem;
    padding: 0 1rem 1rem;
    overflow-y: auto;
  }
</style>
