<script lang="ts">
  import { freePhoto } from "@lib/landmark-images";
  import { portal } from "@lib/portal";
  import { entityHoverPreviewStore } from "@lib/entity-hover-preview.svelte";

  const preview = $derived(entityHoverPreviewStore.entity);
  const anchor = $derived(entityHoverPreviewStore.anchor);

  // Card floats ABOVE the anchor (centered), flipping below near the top edge.
  const style = $derived.by(() => {
    if (!anchor) return "display: none;";
    const half = 130; // Half the card.
    const left = Math.min(
      Math.max(anchor.x, half + 8),
      window.innerWidth - half - 8,
    );
    const flipBelow = anchor.y < 200;
    const top = flipBelow ? anchor.y + 14 : anchor.y - 14;
    return `left: ${left}px; top: ${top}px; translate: -50% ${flipBelow ? "0%" : "-100%"};`;
  });

  const buildingBadge = $derived(
    preview?.kind === "building"
      ? preview.buildingType === "admin"
        ? "Administrative building"
        : preview.buildingType === "non-admin"
          ? "Class building"
          : null
      : null,
  );

  const image = $derived.by(() => {
    if (!preview) return null;
    if (preview.kind === "event") return preview.imageUrl;
    if (preview.kind === "organization") return null;
    return freePhoto(preview.kind, preview.name, null);
  });
  const meta = $derived(
    preview?.kind === "building"
      ? buildingBadge
      : preview?.kind === "dorm"
        ? dormBadge
        : preview?.category,
  );
  const hint = $derived(
    !preview || preview.kind === "event"
      ? null
      : preview.kind === "building" || preview.kind === "dorm"
        ? preview.directions
        : preview.description,
  );

  const dormBadge = $derived(
    preview?.kind === "dorm"
      ? preview.isUpManaged
        ? "UP dorm"
        : "Private dorm"
      : null,
  );
</script>

{#if preview && anchor}
  <div class="preview" {style} aria-hidden="true" use:portal>
    {#if image}
      <img src={image} alt="" loading="lazy" decoding="async" />
    {/if}
    <div>
      <strong>{preview.kind === "event" ? preview.title : preview.name}</strong>
      {#if meta}<p class="quiet">{meta}</p>{/if}
      {#if hint}<p>{hint.length > 90 ? `${hint.slice(0, 88)}…` : hint}</p>{/if}
    </div>
  </div>
{/if}

<style>
  .preview {
    position: fixed;
    z-index: var(--z-chrome-popover, 17);
    width: 16.25rem;
    border-radius: var(--radius-xl);
    background: var(--theme-surface);
    box-shadow: var(--shadow-panel);
    color: var(--theme-text);
    font-size: 0.875rem;
    line-height: 1.4;
    pointer-events: none;
    overflow: hidden;
  }

  img {
    display: block;
    width: 100%;
    height: 7.25rem;
    background: var(--theme-soft);
    object-fit: cover;
  }

  div > div {
    display: grid;
    gap: 0.25rem;
    padding: 0.75rem 0.875rem;
  }

  strong {
    font-size: 1rem;
    font-weight: 600;
    line-height: 1.3;
  }

  .quiet {
    color: var(--theme-text-muted);
  }
</style>
