<script lang="ts">
  import { onMount } from "svelte";

  type Props = {
    blocked?: boolean;
  };
  let { blocked = false }: Props = $props();

  const STORAGE_KEY = "rtba-crib-overlay-seen-v1";
  const SERVER_ADDRESS = "mc.stimmie.dev";

  type TabId = "crib" | "hosting";

  let eligible = $state(false);
  let dismissed = $state(false);
  let activeTab = $state<TabId>("crib");
  let copied = $state(false);

  const open = $derived(eligible && !dismissed && !blocked);

  onMount(() => {
    const params = new URLSearchParams(window.location.search);
    const preview = params.get("previewCrib");
    const forcePreview = preview === "1" || preview === "hosting";
    if (preview === "hosting") {
      activeTab = "hosting";
    }
    let seen = false;
    try {
      seen = localStorage.getItem(STORAGE_KEY) === "1";
    } catch {
      // private mode
    }
    if (forcePreview || !seen) {
      eligible = true;
    }
  });

  function dismiss() {
    dismissed = true;
    try {
      localStorage.setItem(STORAGE_KEY, "1");
    } catch {
      // Private mode fallback
    }
  }

  async function copyAddress() {
    try {
      await navigator.clipboard.writeText(SERVER_ADDRESS);
      copied = true;
      setTimeout(() => {
        copied = false;
      }, 2000);
    } catch {
      copied = false;
    }
  }

  function handleKeydown(event: KeyboardEvent) {
    if (open && event.key === "Escape") {
      dismiss();
    }
  }
</script>

<svelte:window onkeydown={handleKeydown} />

{#if open}
  <div class="crib-backdrop">
    <button
      type="button"
      class="crib-scrim"
      aria-label="Close overlay"
      onclick={dismiss}
    ></button>
    <div
      class="crib-dialog" data-site={activeTab}
      role="dialog"
      aria-modal="true"
      aria-labelledby="rtba-crib-overlay-title"
      tabindex="-1"
    >
      <div class="crib-media">
        <img
          src={activeTab === "crib" ? "/crib/spawn.webp" : "/mc-hosting.webp"}
          alt={activeTab === "crib"
            ? "The Crib spawn"
            : "Forest canopy"}
          width="900"
          height="391"
        />
        <button
          type="button"
          class="crib-close"
          aria-label="Close overlay"
          onclick={dismiss}
        >
          &times;
        </button>
      </div>

      <div class="crib-body">
        <div
          class="crib-tabs"
          role="tablist"
          aria-label="Game servers and hosting"
        >
          <button
            type="button"
            role="tab"
            id="rtba-crib-tab-server"
            class="crib-tab"
            aria-selected={activeTab === "crib"}
            aria-controls="rtba-crib-panel-server"
            onclick={() => (activeTab = "crib")}
          >
            The Crib
          </button>
          <button
            type="button"
            role="tab"
            id="rtba-crib-tab-hosting"
            class="crib-tab"
            aria-selected={activeTab === "hosting"}
            aria-controls="rtba-crib-panel-hosting"
            onclick={() => (activeTab = "hosting")}
          >
            Game Hosting
          </button>
        </div>

        {#if activeTab === "crib"}
          <div
            class="crib-panel"
            role="tabpanel"
            id="rtba-crib-panel-server"
            aria-labelledby="rtba-crib-tab-server"
          >
            <h2 id="rtba-crib-overlay-title">Play Minecraft on The Crib</h2>
            <p>Join with Minecraft Java or Bedrock Edition.</p>

            <div class="crib-info-row">
              <span class="crib-info-label">Server address</span>
              <button
                type="button"
                class="crib-address-copy"
                onclick={copyAddress}
                title="Copy server address"
              >
                <code>{SERVER_ADDRESS}</code>
                <span>{copied ? "Copied" : "Copy"}</span>
              </button>
            </div>

            <div class="crib-actions">
              <a
                class="crib-btn crib-btn-primary"
                href="https://crib.stimmie.dev"
                target="_blank"
                rel="noopener noreferrer"
                onclick={dismiss}
              >
                Visit The Crib
              </a>
              <a
                class="crib-btn crib-btn-secondary"
                href="https://discord.gg/qdZfGqeubN"
                target="_blank"
                rel="noopener noreferrer"
                onclick={dismiss}
              >
                Discord
              </a>
            </div>
          </div>
        {:else}
          <div
            class="crib-panel"
            role="tabpanel"
            id="rtba-crib-panel-hosting"
            aria-labelledby="rtba-crib-tab-hosting"
          >
            <h2 id="rtba-crib-overlay-title">Game server hosting</h2>
            <p>Host your own Minecraft, Terraria or Valheim server in Singapore.</p>

            <div class="crib-info-row">
              <span class="crib-info-label">Stimmie’s Game Servers</span>
              <span class="crib-info-value">From ₱750 a month</span>
            </div>

            <div class="crib-actions">
              <a
                class="crib-btn crib-btn-primary"
                href="https://games.stimmie.dev"
                target="_blank"
                rel="noopener noreferrer"
                onclick={dismiss}
              >
                View plans
              </a>
              <a
                class="crib-btn crib-btn-secondary"
                href="https://m.me/stimmieuwu"
                target="_blank"
                rel="noopener noreferrer"
                onclick={dismiss}
              >
                Message me
              </a>
            </div>
          </div>
        {/if}
      </div>
    </div>
  </div>
{/if}

<style>
  @font-face {
    font-family: "Crib Jersey";
    src: url("/crib/jersey-25-latin-400-normal.woff2") format("woff2");
    font-display: swap;
  }

  @font-face {
    font-family: "Crib Bricolage";
    src: url("/crib/bricolage-grotesque-latin-wght-normal.woff2") format("woff2");
    font-weight: 200 800;
    font-display: swap;
  }

  .crib-backdrop {
    position: fixed;
    inset: 0;
    z-index: 90;
    display: grid;
    place-items: center;
    padding: max(12px, env(safe-area-inset-top))
      max(12px, env(safe-area-inset-right))
      max(12px, env(safe-area-inset-bottom))
      max(12px, env(safe-area-inset-left));
  }

  .crib-scrim {
    position: fixed;
    inset: 0;
    border: 0;
    padding: 0;
    background: rgba(15, 11, 10, 0.64);
    backdrop-filter: blur(2px);
    cursor: default;
  }

  .crib-dialog {
    position: relative;
    z-index: 1;
    width: min(100%, 408px);
    max-height: calc(100dvh - 24px);
    display: flex;
    flex-direction: column;
    overflow: hidden;
    border-radius: 12px;
    --accent: #ffb347;
    --edge: #c97b1f;
    --display: "Crib Jersey", system-ui, sans-serif;
    font-family: "Crib Bricolage", system-ui, sans-serif;
    color: oklch(93.4% 0.037 79);
    background: oklch(18.5% 0.012 25);
    border: 1px solid #f7e7ce33;
  }

  .crib-dialog[data-site="hosting"] {
    background: #281e1a;
    --accent: #ffb547;
    --edge: #66371e;
  }

  .crib-dialog :focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }

  .crib-media {
    position: relative;
    flex-shrink: 0;
    aspect-ratio: 900 / 391;
    max-height: 30dvh;
    background: #181110;
  }

  .crib-media img {
    position: absolute;
    inset: 0;
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .crib-close {
    position: absolute;
    top: 10px;
    right: 10px;
    width: 44px;
    height: 44px;
    border: 0;
    border-radius: 8px;
    background: rgba(15, 11, 10, 0.72);
    color: #ffffff;
    font-size: 20px;
    line-height: 1;
    cursor: pointer;
    display: grid;
    place-items: center;
  }

  .crib-close:hover {
    background: rgba(15, 11, 10, 0.9);
  }

  .crib-body {
    padding: 20px;
    display: flex;
    flex-direction: column;
    gap: 12px;
    overflow-y: auto;
    -webkit-overflow-scrolling: touch;
  }

  .crib-tabs {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 4px;
    padding: 4px;
    border-radius: 8px;
    border: 1px solid #f7e7ce40;
    background: #0003;
  }

  .crib-tab {
    min-height: 44px;
    padding: 6px 10px;
    border: 0;
    border-radius: 7px;
    background: transparent;
    color: oklch(78% 0.03 75);
    font: inherit;
    font-size: 0.875rem;
    font-weight: 600;
    cursor: pointer;
    transition:
      background 120ms ease,
      color 120ms ease;
  }

  .crib-tab:hover {
    color: inherit;
  }

  .crib-tab[aria-selected="true"] {
    background: var(--accent);
    color: #1c0f0d;
  }

  .crib-panel {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .crib-panel h2 {
    margin: 0;
    font: 400 2rem/1 var(--display);
    color: inherit;
  }

  .crib-panel p {
    margin: 0;
    font-size: 0.9375rem;
    line-height: 1.5;
    color: oklch(78% 0.03 75);
  }

  .crib-info-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px 12px;
    padding: 10px 12px;
    border-radius: 8px;
    border: 1px solid #f7e7ce40;
    background: #0003;
  }

  .crib-info-label {
    font-size: 0.8125rem;
    color: oklch(78% 0.03 75);
  }

  .crib-info-value {
    font-size: 0.875rem;
    font-weight: 600;
    color: inherit;
  }

  .crib-address-copy {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    border: 0;
    background: transparent;
    color: inherit;
    font: inherit;
    cursor: pointer;
    padding: 2px 0;
  }

  .crib-address-copy code {
    font-size: 0.875rem;
    font-weight: 600;
  }

  .crib-address-copy span {
    font-size: 0.75rem;
    font-weight: 600;
    color: var(--accent);
  }

  .crib-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 4px;
  }

  .crib-btn {
    flex: 1 1 140px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 44px;
    padding: 0 8px;
    border-radius: 8px;
    font: 400 1.375rem/1 var(--display);
    text-decoration: none;
    text-align: center;
  }

  .crib-btn-primary {
    background: var(--accent);
    color: #1c0f0d;
    box-shadow: 0 4px 0 var(--edge);
  }

  .crib-btn-secondary {
    background: #1c0f0d;
    color: #f7e7ce;
    box-shadow: 0 4px 0 #8f7d63;
  }

  .crib-btn:hover {
    filter: brightness(1.12);
  }

  .crib-btn:active {
    transform: translateY(3px);
    box-shadow: none;
  }

  @media (max-width: 480px) {
    .crib-body {
      padding: 16px;
      gap: 12px;
    }

    .crib-panel h2 {
      font-size: 1.75rem;
    }

    .crib-panel p {
      font-size: 0.875rem;
    }

    .crib-tab {
      min-height: 40px;
      font-size: 0.8125rem;
    }
  }
</style>
