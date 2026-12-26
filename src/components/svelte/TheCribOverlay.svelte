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
      class="crib-dialog"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rtba-crib-overlay-title"
      tabindex="-1"
    >
      <div class="crib-media">
        <img
          src={activeTab === "crib" ? "/crib-pond.webp" : "/mc-hosting.webp"}
          alt={activeTab === "crib"
            ? "The Crib Minecraft lantern pond at dusk"
            : "HearthCraft Minecraft server world hosted by Stimmie"}
          width="640"
          height="360"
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
          aria-label="Minecraft servers and hosting"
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
            Server Hosting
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
            <p>
              Bring your friends and build a home. Java and Bedrock players can
              join.
            </p>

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
            <h2 id="rtba-crib-overlay-title">Minecraft server hosting</h2>
            <p>
              Need a 24/7 server for your friends? Java and Bedrock, mods or
              plugins, setup and hosting in Singapore.
            </p>

            <div class="crib-info-row">
              <span class="crib-info-label">Hosted by Stimmie</span>
              <span class="crib-info-value">From ₱750/mo via GCash</span>
            </div>

            <div class="crib-actions">
              <a
                class="crib-btn crib-btn-primary"
                href="https://minecraft.stimmie.dev"
                target="_blank"
                rel="noopener noreferrer"
                onclick={dismiss}
              >
                See hosting plans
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
    border-radius: 16px;
    border: 1px solid var(--theme-border, #3a3330);
    background: var(--theme-surface, #ffffff);
    color: var(--theme-text, #1f1918);
    box-shadow: 0 20px 48px rgba(0, 0, 0, 0.42);
  }

  .crib-media {
    position: relative;
    flex-shrink: 0;
    aspect-ratio: 16 / 9;
    max-height: 30dvh;
    background: #181110;
  }

  .crib-media img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .crib-close {
    position: absolute;
    top: 10px;
    right: 10px;
    width: 36px;
    height: 36px;
    border: 0;
    border-radius: 999px;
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
    border-radius: 10px;
    border: 1px solid var(--theme-border, #3a3330);
    background: var(--theme-surface-2, rgba(0, 0, 0, 0.04));
  }

  .crib-tab {
    min-height: 36px;
    padding: 6px 10px;
    border: 0;
    border-radius: 7px;
    background: transparent;
    color: var(--theme-text-2, #5c5350);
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
    background: color-mix(in srgb, currentColor 10%, transparent);
    color: var(--theme-text, #1f1918);
    box-shadow:
      inset 0 0 0 1px var(--theme-border, #3a3330),
      0 1px 2px rgba(0, 0, 0, 0.16);
  }

  .crib-panel {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .crib-panel h2 {
    margin: 0;
    font-size: 1.25rem;
    line-height: 1.25;
    color: inherit;
  }

  .crib-panel p {
    margin: 0;
    font-size: 0.9375rem;
    line-height: 1.5;
    color: var(--theme-text-2, #5c5350);
  }

  .crib-info-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px 12px;
    padding: 10px 12px;
    border-radius: 10px;
    border: 1px solid var(--theme-border, #7a716d);
    background: var(--theme-surface-2, rgba(0, 0, 0, 0.04));
  }

  .crib-info-label {
    font-size: 0.8125rem;
    color: var(--theme-text-2, #5c5350);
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
    color: var(--theme-accent-text, #a8362b);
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
    padding: 0 16px;
    border-radius: 10px;
    font-size: 0.875rem;
    font-weight: 600;
    text-decoration: none;
    text-align: center;
  }

  .crib-btn-primary {
    background: #a8362b;
    color: #ffffff;
  }

  .crib-btn-primary:hover {
    background: #8f2d23;
  }

  .crib-btn-secondary {
    border: 1px solid var(--theme-border, #7a716d);
    color: inherit;
    background: transparent;
  }

  .crib-btn-secondary:hover {
    background: var(--theme-surface-2, rgba(0, 0, 0, 0.06));
  }

  @media (max-width: 480px) {
    .crib-body {
      padding: 16px;
      gap: 12px;
    }

    .crib-panel h2 {
      font-size: 1.125rem;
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
