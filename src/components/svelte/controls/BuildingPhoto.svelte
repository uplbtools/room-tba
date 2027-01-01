<script lang="ts">
  import DesignIcon from "@ui/DesignIcon.svelte";
  import Button from "@ui/ui/Button.svelte";
  import {
    landmarkImages,
    needsStreetViewLookup,
    type LandmarkKind,
  } from "@lib/landmark-images";
  import {
    lookupStreetView,
    type StreetViewPano,
  } from "@lib/street-view-lookup";
  import { getGoogleStreetViewUrl } from "@lib/google-maps-links";
  import { trackOverlay } from "@lib/track-overlay.svelte";

  type Props = {
    /** Manifest key prefix; the gallery serves dorms, places and orgs too. */
    kind?: LandmarkKind;
    /** Contributor-uploaded photo, stored in R2. Always shown first. */
    imageUrl?: string | null;
    name: string;
    lat?: number | null;
    lon?: number | null;
    /** Cached Street View lookup (migration 0052). Null means no coverage. */
    panoId?: string | null;
    /** Capture month, "2026-02". Some campus imagery is a decade old. */
    captured?: string | null;
    /** A sideways strip (overview) or every photo at once (Photos tab). */
    layout?: "strip" | "grid";
    /** Say so when there is no photo, instead of showing nothing. */
    showEmpty?: boolean;
    /** Opens the photo upload; leave it out when this person has none. */
    onsuggest?: () => void;
  };

  const {
    kind,
    imageUrl,
    name,
    lat,
    lon,
    panoId,
    captured,
    layout = "strip",
    showEmpty = false,
    onsuggest,
  }: Props = $props();

  const googleKey = $derived(import.meta.env.PUBLIC_GOOGLE_MAPS_API_KEY);

  // No manifest entry (food spots, stores, newer dorms): one cached metadata
  // request when the sheet opens, so the image only loads for a real pano.
  let lookedUpPano = $state<StreetViewPano | null>(null);
  let looking = $state(false);
  $effect(() => {
    lookedUpPano = null;
    looking = false;
    const input = { kind, name, lat, lon, panoId, googleKey };
    if (!needsStreetViewLookup(input)) return;
    let live = true;
    looking = true;
    void lookupStreetView(
      { lat: Number(lat), lng: Number(lon) },
      googleKey as string,
    ).then((pano) => {
      if (!live) return;
      lookedUpPano = pano;
      looking = false;
    });
    return () => {
      live = false;
    };
  });

  const images = $derived(
    landmarkImages({
      kind,
      name,
      imageUrl,
      lat,
      lon,
      panoId,
      googleKey,
      lookedUpPano,
      captured,
    }),
  );

  let index = $state(0);
  let viewerOpen = $state(false);
  // Panels are reused across buildings; a stale index past the end of a
  // shorter gallery would render nothing.
  $effect(() => {
    void name;
    index = 0;
    viewerOpen = false;
  });

  const current = $derived(images[Math.min(index, images.length - 1)]);

  /** "2026-02" reads as a date, not a version. */
  const capturedLabel = $derived.by(() => {
    const month = captured ?? lookedUpPano?.date;
    if (!month || current?.source !== "street-view") return null;
    const [y, m] = month.split("-");
    if (!y) return null;
    if (!m) return y;
    const date = new Date(Number(y), Number(m) - 1, 1);
    return Number.isNaN(date.getTime())
      ? month
      : date.toLocaleDateString(undefined, { month: "long", year: "numeric" });
  });

  /**
   * The one credit line. Street View's own image already carries Google's
   * logo and "© Google", so the caption says what it is and when it was
   * taken; only an uploader's name (a photo sphere somebody shared) adds a
   * credit of its own.
   */
  const creditText = $derived.by(() => {
    if (!current) return null;
    if (current.source !== "street-view") return current.credit ?? null;
    const owner = current.credit
      ?.replace(/^Street View image\s*/i, "")
      .trim();
    return owner && !/google/i.test(owner)
      ? `Street View, ${owner}`
      : "Street View";
  });

  /** Where "Open in Google Maps Street View" goes: the pinned pano, else the pin. */
  const streetViewHref = $derived.by(() => {
    if (current?.source !== "street-view") return null;
    let pano: string | null = null;
    try {
      pano = new URL(current.src).searchParams.get("pano");
    } catch {
      pano = null;
    }
    if (pano) {
      return `https://www.google.com/maps/@?api=1&map_action=pano&pano=${encodeURIComponent(pano)}`;
    }
    return lat != null && lon != null
      ? getGoogleStreetViewUrl(Number(lat), Number(lon))
      : null;
  });

  const prev = () => {
    index = (index - 1 + images.length) % images.length;
  };
  const next = () => {
    index = (index + 1) % images.length;
  };

  function open(i: number) {
    index = i;
    viewerOpen = true;
  }

  /**
   * Street View images are billed per request, so one only loads once it is
   * on screen; `loading="lazy"` starts far too early in a sideways row.
   */
  function loadWhenSeen(img: HTMLImageElement, src: string) {
    if (typeof IntersectionObserver === "undefined") {
      img.src = src;
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      img.src = src;
      observer.disconnect();
    });
    observer.observe(img);
    return { destroy: () => observer.disconnect() };
  }

  const credits = $derived([
    ...new Map(
      images.flatMap((image) =>
        image.source === "street-view"
          ? [["Street View images © Google", null] as const]
          : image.credit
            ? [[image.credit, image.creditUrl ?? null] as const]
            : [],
      ),
    ),
  ]);

  let viewerEl = $state<HTMLDialogElement | null>(null);

  $effect(() => {
    const dialog = viewerEl;
    if (!dialog) return;
    if (viewerOpen && !dialog.open) dialog.showModal();
    else if (!viewerOpen && dialog.open) dialog.close();
  });

  // Back closes the viewer before it leaves the place.
  trackOverlay(
    "photo-viewer",
    () => viewerOpen,
    () => {
      viewerOpen = false;
    },
  );

  function onViewerKey(event: KeyboardEvent) {
    // Esc closes only the viewer (the dialog does that itself). The app's
    // window-level Esc would also close the place sheet behind it.
    if (event.key === "Escape") {
      event.stopPropagation();
      return;
    }
    if (images.length < 2) return;
    if (event.key === "ArrowLeft") prev();
    else if (event.key === "ArrowRight") next();
  }
</script>

{#if current}
  <div class={["photos", layout, images.length === 1 && "single"]}>
    {#each images as image, i (image.src)}
      <button
        type="button"
        aria-label={images.length === 1
          ? `View ${name} photo full screen`
          : `View ${name} photo ${i + 1} of ${images.length} full screen`}
        onclick={() => open(i)}
      >
        <img
          use:loadWhenSeen={image.src}
          alt={image.alt}
          decoding="async"
          draggable="false"
          referrerpolicy="strict-origin-when-cross-origin"
        />
      </button>
    {/each}
  </div>
  {#if layout === "grid"}
    {#each credits as [text, url] (text)}
      <p class="credit">
        {#if url}
          <a href={url} target="_blank" rel="noopener noreferrer">{text}</a>
        {:else}
          {text}
        {/if}
      </p>
    {/each}
  {/if}

  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
  <dialog
    bind:this={viewerEl}
    class="building-photo__viewer"
    aria-label="{name} photos"
    onclose={() => (viewerOpen = false)}
    onkeydown={onViewerKey}
  >
    {#if viewerOpen}
      <button
        type="button"
        class="round close"
        aria-label="Close photo viewer"
        onclick={() => (viewerOpen = false)}
      >
        <DesignIcon name="close" size={22} />
      </button>
      <div class="stage">
        <img
          src={current.src}
          alt={current.alt}
          referrerpolicy="strict-origin-when-cross-origin"
        />
        {#if images.length > 1}
          <button
            type="button"
            class="round prev"
            onclick={prev}
            aria-label="Previous photo"
          >
            <DesignIcon name="back" size={22} />
          </button>
          <button
            type="button"
            class="round next"
            onclick={next}
            aria-label="Next photo"
          >
            <DesignIcon name="back" size={22} />
          </button>
        {/if}
      </div>
      <p class="caption">
        <strong>
          {name}{images.length > 1
            ? `, ${Math.min(index, images.length - 1) + 1} of ${images.length}`
            : ""}
        </strong>
        {#if creditText || capturedLabel}
          <span>
            {#if current.creditUrl}
              <a
                href={current.creditUrl}
                target="_blank"
                rel="noopener noreferrer">{creditText}</a
              >{:else}{creditText}{/if}{capturedLabel
              ? `, ${capturedLabel}`
              : ""}
          </span>
        {/if}
      </p>
      {#if streetViewHref}
        <a
          class="street"
          href={streetViewHref}
          target="_blank"
          rel="noopener noreferrer"
        >
          <DesignIcon name="external" />
          Open in Street View
        </a>
      {/if}
    {/if}
  </dialog>
{:else if showEmpty && !looking}
  <div class="empty">
    <DesignIcon name="image" size={28} />
    <strong>No photo yet</strong>
    <p>Been here? Help others recognize it.</p>
    {#if onsuggest}
      <Button kind="soft" size="small" onclick={onsuggest}>
        {#snippet icon()}<DesignIcon name="plus" />{/snippet}
        Suggest a photo
      </Button>
    {/if}
  </div>
{/if}

<style>
  .photos button {
    display: block;
    border-radius: var(--radius-xl);
    background: var(--theme-soft);
    overflow: hidden;
    cursor: pointer;
  }

  .photos button:focus-visible {
    outline: 3px solid var(--theme-focus);
    outline-offset: -3px;
  }

  .photos img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .strip {
    display: flex;
    gap: 0.5rem;
    margin-inline: calc(-1 * var(--sheet-pad, 1rem));
    padding-inline: var(--sheet-pad, 1rem);
    overflow-x: auto;
    overscroll-behavior-x: contain;
    scroll-padding-inline: var(--sheet-pad, 1rem);
    scroll-snap-type: x proximity;
    scrollbar-width: none;
  }

  .strip button {
    flex: 0 0 84%;
    height: 9.375rem;
    scroll-snap-align: start;
  }

  :global(.bottom-sheet-root--preview) .strip button {
    flex-basis: 70%;
    height: 8.125rem;
  }

  .strip.single button {
    flex-basis: 100%;
  }

  .grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.5rem;
  }

  .grid button {
    height: 6.875rem;
  }

  .grid button:first-child {
    grid-column: 1 / -1;
    height: 11.25rem;
  }

  .credit {
    color: var(--theme-text-muted);
    font-size: 0.875rem;
    line-height: 1.4;
  }

  .empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.5rem;
    padding: 1rem;
    border: 1.5px dashed var(--theme-line-strong);
    border-radius: var(--radius-xl);
    color: var(--theme-text-muted);
    font-size: 0.875rem;
    line-height: 1.4;
    text-align: center;
  }

  .empty strong {
    color: var(--theme-text);
    font-size: 1rem;
    font-weight: 600;
    line-height: 1.3;
  }

  /* Photos are judged on a dark ground in both themes. */
  .building-photo__viewer {
    width: 100vw;
    max-width: none;
    height: 100dvh;
    max-height: none;
    margin: 0;
    padding: 0;
    border: 0;
    background: #1e1916;
    color: #fff;
    overflow: hidden;
  }

  .building-photo__viewer[open] {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 1rem;
  }

  .stage {
    position: relative;
    display: flex;
    justify-content: center;
    width: 100%;
    min-height: 0;
  }

  .stage img {
    width: 100%;
    max-height: 62dvh;
    object-fit: contain;
  }

  .round {
    position: absolute;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 2.75rem;
    height: 2.75rem;
    border-radius: var(--radius-full);
    background: #fff;
    color: #18181b;
    cursor: pointer;
  }

  .round:hover {
    background: #f0eeee;
  }

  .round:focus-visible,
  .street:focus-visible {
    outline: 3px solid #fff;
    outline-offset: 2px;
  }

  .close {
    top: max(1rem, env(safe-area-inset-top, 0px));
    right: 1rem;
    z-index: 1;
  }

  .prev {
    top: calc(50% - 1.375rem);
    left: 0.75rem;
  }

  .next {
    top: calc(50% - 1.375rem);
    right: 0.75rem;
    rotate: 180deg;
  }

  .caption {
    padding-inline: 1rem;
    font-size: 0.875rem;
    line-height: 1.4;
    text-align: center;
  }

  .caption strong,
  .caption span {
    display: block;
  }

  .caption strong {
    font-size: 1rem;
    font-weight: 600;
  }

  .street {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    height: 3rem;
    padding: 0 1rem;
    border-radius: var(--radius-xl);
    background: #fff;
    color: #18181b;
    font-weight: 600;
  }

  @media (min-width: 48rem) {
    .strip button {
      height: 10rem;
    }

    .stage {
      width: min(65rem, calc(100vw - 12rem));
    }

    .stage img {
      max-height: 68dvh;
      border-radius: var(--radius-2xl);
    }

    .close {
      top: 1.75rem;
      right: 2rem;
    }

    .prev {
      left: -5.5rem;
    }

    .next {
      right: -5.5rem;
    }
  }
</style>
