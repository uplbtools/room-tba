<script lang="ts">
  import { onMount } from "svelte";

  type Props = {
    blocked?: boolean;
  };
  let { blocked = false }: Props = $props();

  const STORAGE_KEY = "rtba-crib-overlay-seen-v1";
  const SERVER_ADDRESS = "mc.stimmie.dev";

  let eligible = $state(false);
  let dismissed = $state(false);
  let copied = $state(false);

  const open = $derived(eligible && !dismissed && !blocked);

  onMount(() => {
    const params = new URLSearchParams(window.location.search);
    const forcePreview = params.get("previewCrib") === "1";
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
          src="/crib-pond.webp"
          alt="The Crib Minecraft lantern pond at dusk"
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
        <h2 id="rtba-crib-overlay-title">Play Minecraft on The Crib</h2>
        <p>Bring your friends and build a home. Java and Bedrock players can join.</p>

        <div class="crib-address">
          <span class="crib-address-label">Server address</span>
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
    padding: 16px;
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
    width: min(100%, 400px);
    overflow: hidden;
    border-radius: 16px;
    border: 1px solid var(--theme-border, #3a3330);
    background: var(--theme-surface, #ffffff);
    color: var(--theme-text, #1f1918);
    box-shadow: 0 20px 48px rgba(0, 0, 0, 0.42);
  }

  .crib-media {
    position: relative;
    aspect-ratio: 16 / 9;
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
    top: 12px;
    right: 12px;
    width: 32px;
    height: 32px;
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
  }

  .crib-body h2 {
    margin: 0;
    font-size: 1.25rem;
    line-height: 1.25;
    color: inherit;
  }

  .crib-body p {
    margin: 0;
    font-size: 0.9375rem;
    line-height: 1.5;
    color: var(--theme-text-2, #5c5350);
  }

  .crib-address {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 10px 12px;
    border-radius: 10px;
    border: 1px solid var(--theme-border, #7a716d);
    background: var(--theme-surface-2, rgba(0, 0, 0, 0.04));
  }

  .crib-address-label {
    font-size: 0.8125rem;
    color: var(--theme-text-2, #5c5350);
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
    padding: 0;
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
    gap: 8px;
    margin-top: 4px;
  }

  .crib-btn {
    flex: 1 1 auto;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 40px;
    padding: 0 16px;
    border-radius: 10px;
    font-size: 0.875rem;
    font-weight: 600;
    text-decoration: none;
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
</style>
