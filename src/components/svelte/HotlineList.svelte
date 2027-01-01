<script lang="ts">
  import {
    EMERGENCY_HOTLINE_CATEGORIES,
    type EmergencyHotline,
    emergencyHotlinesVCard,
    emergencyHotlineTel,
    formatHotlineNumber,
  } from "@constants/emergency-hotlines";
  import { copyTextToClipboard } from "@lib/clipboard";
  import { toastStore } from "@lib/store.svelte";
  import DesignIcon from "./DesignIcon.svelte";
  import Button from "./ui/Button.svelte";
  import Row from "./ui/Row.svelte";

  const [national, ...others] = EMERGENCY_HOTLINE_CATEGORIES;
  const first = national.entries[0];
  /** Who to reach first, until the whole list is asked for. */
  const SHORT = new Set([
    "University Health Service",
    "Los Baños Doctors Hospital",
    "UPLB Security and Safety Office",
    "Los Baños Police Station",
    "Los Baños Fire Station",
  ]);
  let all = $state(false);
  // Short, campus and town read as one group: whoever is closest.
  const grouped = $derived(
    all
      ? others
      : [
          others[0],
          {
            name: "Campus and town",
            entries: others.slice(1).flatMap((group) => [...group.entries]),
          },
        ],
  );
  const groups = $derived(
    grouped
      .map((group) => ({
        name: group.name,
        entries: (group.entries as readonly EmergencyHotline[]).filter(
          (entry) => all || SHORT.has(entry.name),
        ),
      }))
      .filter((group) => group.entries.length > 0),
  );

  async function copy(number: string) {
    try {
      await copyTextToClipboard(number);
      toastStore.show(`Copied ${number}.`, "success");
    } catch {
      toastStore.show("Couldn’t copy the number.", "error");
    }
  }

  // Built on the device, so saving works offline like the list itself.
  function saveContacts() {
    const blob = new Blob([emergencyHotlinesVCard()], {
      type: "text/vcard;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "uplb-emergency-hotlines.vcf";
    // Safari needs the link in the document, and iOS/Android browsers can
    // cancel the download if the URL is revoked right after the click.
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }
</script>

{#snippet reach(name: string, number: string, kind: "primary" | "soft")}
  {@const label = formatHotlineNumber(number)}
  <!-- A phone calls; anything with a mouse copies the number instead. -->
  <span class="call">
    <Button
      {kind}
      size="small"
      href={emergencyHotlineTel(number)}
      aria-label={`Call ${name}, ${label}`}
    >
      Call
    </Button>
  </span>
  <span class="copy">
    <Button
      {kind}
      size="small"
      aria-label={`Copy ${name}, ${label}`}
      onclick={() => void copy(label)}
    >
      Copy
    </Button>
  </span>
{/snippet}

<div class="first">
  <div>
    <strong>{first.numbers[0]}</strong>
    <p>{first.name}</p>
  </div>
  {@render reach(first.name, first.numbers[0], "primary")}
</div>
{#each groups as group (group.name)}
  <section aria-labelledby={`hotlines-${group.name}`}>
    <h3 id={`hotlines-${group.name}`}>{group.name}</h3>
    <ul>
      {#each group.entries as entry (entry.name)}
        {#if all && entry.numbers.length > 1}
          {#each entry.numbers as number (number)}
            <Row title={entry.name} detail={formatHotlineNumber(number)}>
              {#snippet trailing()}{@render reach(
                  entry.name,
                  number,
                  "soft",
                )}{/snippet}
            </Row>
          {/each}
        {:else}
          {@const [number = "", ...more] = entry.numbers}
          <Row
            title={entry.name}
            detail={`${formatHotlineNumber(number)}${more.length > 0 ? `, and ${more.length} more` : ""}`}
          >
            {#snippet trailing()}{@render reach(
                entry.name,
                number,
                "soft",
              )}{/snippet}
          </Row>
        {/if}
      {/each}
    </ul>
  </section>
{/each}
<div class="pair">
  <Button kind="secondary" onclick={() => (all = !all)}>
    {#snippet icon()}<DesignIcon name="list" />{/snippet}
    {all ? "See fewer" : "See all hotlines"}
  </Button>
  <Button kind="secondary" onclick={saveContacts}>
    {#snippet icon()}<DesignIcon name="plus" />{/snippet}
    Save contacts
  </Button>
</div>

<style>
  .first {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    padding: 0.625rem 0.75rem;
    border-radius: var(--radius-xl);
    background: var(--theme-soft);
  }

  .first div {
    flex: 1;
  }

  strong {
    font-size: 1.625rem;
    font-weight: 700;
    line-height: 1.2;
  }

  p {
    font-size: 0.875rem;
    line-height: 1.4;
  }

  h3 {
    margin-bottom: 0.25rem;
    font-size: 0.875rem;
    font-weight: 600;
    line-height: 1.3;
  }

  .pair {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(9rem, 1fr));
    gap: 0.5rem;
  }

  .copy {
    display: none;
  }

  @media (hover: hover) and (pointer: fine) {
    .call {
      display: none;
    }

    .copy {
      display: inline;
    }
  }
</style>
