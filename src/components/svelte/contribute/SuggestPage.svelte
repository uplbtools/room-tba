<script lang="ts">
  import { ANONYMOUS_SUBMITTER_NAME } from "@constants/proposals";
  import { CR_FACILITIES, sanitizeCrFacilities } from "@constants/cr-facilities";
  import {
    resolveSubmitterName,
    submitEntityProposal,
  } from "@lib/proposals/client";
  import { sendPhoto } from "@lib/proposals/photo";
  import { hoursLine, type SuggestTarget } from "@lib/quick-suggest";
  import { UPLOAD_MAX_BYTES } from "@lib/r2-upload-core";
  import {
    adminAuthStore,
    contributeStore,
    mapToolsStore,
  } from "@lib/store.svelte";
  import ProposalLicenseNote from "@ui/editor/ProposalLicenseNote.svelte";
  import DesignIcon from "@ui/DesignIcon.svelte";
  import Button from "@ui/ui/Button.svelte";
  import Chip from "@ui/ui/Chip.svelte";
  import Field from "@ui/ui/Field.svelte";
  import Notice from "@ui/ui/Notice.svelte";
  import PanelHeader from "@ui/ui/PanelHeader.svelte";

  import SentPage from "./SentPage.svelte";

  /** One question about one thing on the map, sent to an editor to check. */
  let { target, onclose }: { target: SuggestTarget; onclose: () => void } =
    $props();

  const TITLES: Record<SuggestTarget["kind"], string> = {
    hours: "Add opening hours",
    photo: "Add a photo",
    directions: "Help others find it",
    comfort: "What’s in the comfort rooms?",
    "class-room": "Suggest a room",
  };
  const DAYS = [
    ["M", "Monday"],
    ["T", "Tuesday"],
    ["W", "Wednesday"],
    ["Th", "Thursday"],
    ["F", "Friday"],
    ["Sa", "Saturday"],
    ["Su", "Sunday"],
  ] as const;
  const FLOORS = ["Ground", "2nd", "3rd", "Not sure"] as const;

  let days = $state([true, true, true, true, true, false, false]);
  let opens = $state("07:00");
  let closes = $state("18:00");
  let how = $state("");
  let floor = $state<(typeof FLOORS)[number] | null>(null);
  let directions = $state("");
  // svelte-ignore state_referenced_locally (the form starts from the target)
  let facilities = $state(sanitizeCrFacilities(target.crFacilities));
  let roomCode = $state("");
  let name = $state("");
  let photo = $state<File | null>(null);
  let tooBig = $state<number | null>(null);

  let sending = $state(false);
  let error = $state<string | null>(null);
  let step = $state<"form" | "sent" | "failed">("form");

  const back = $derived(
    contributeStore.fromHub
      ? () => mapToolsStore.show("contribute")
      : undefined,
  );
  const photoUrl = $derived(photo && URL.createObjectURL(photo));
  $effect(() => {
    const url = photoUrl;
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  });
  const inMb = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  const maxMb = Math.round(UPLOAD_MAX_BYTES / 1024 / 1024);

  function pickPhoto(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    tooBig = file.size > UPLOAD_MAX_BYTES ? file.size : null;
    photo = tooBig ? null : file;
  }

  /** What changes, or what is still missing before it can be sent. */
  function answer(): { patch: Record<string, unknown> } | { missing: string } {
    switch (target.kind) {
      case "hours": {
        const hours = hoursLine(days, opens, closes);
        return hours
          ? { patch: { hours } }
          : { missing: "Pick the days it opens and both times." };
      }
      case "comfort":
        return facilities.length > 0
          ? { patch: { crFacilities: facilities } }
          : { missing: "Pick at least one thing you’ve seen." };
      case "directions": {
        const where =
          floor && floor !== "Not sure"
            ? `${floor === "Ground" ? "Ground floor" : `${floor} floor`}.`
            : "";
        const text = [where, directions.trim()].filter(Boolean).join(" ");
        return text
          ? { patch: { directions: text } }
          : { missing: "Pick a floor or say how to get there." };
      }
      case "class-room":
        return roomCode.trim()
          ? { patch: { roomCode: roomCode.trim() } }
          : { missing: "Type the room code." };
      case "photo":
        return photo
          ? { patch: { imageUrl: target.imageUrl ?? null } }
          : { missing: "Choose a photo first." };
    }
  }

  async function send(event?: SubmitEvent) {
    event?.preventDefault();
    error = null;
    const ready = answer();
    if ("missing" in ready) {
      error = ready.missing;
      return;
    }
    const proposal = {
      entityType: target.entityType,
      entityId: target.id,
      baseVersion: target.version,
      patch: ready.patch,
      submitterName:
        resolveSubmitterName({
          displayName: adminAuthStore.displayName,
          username: adminAuthStore.username,
          draftName: name,
        }) || ANONYMOUS_SUBMITTER_NAME,
      submitterNote: how.trim(),
    };
    sending = true;
    try {
      const result = photo
        ? await sendPhoto(proposal, photo)
        : await submitEntityProposal(proposal);
      if (result.ok) step = "sent";
      else error = result.error ?? "Couldn’t send it. Try again.";
      if (!result.ok) step = "form";
    } catch {
      // No answer from the server at all: most likely the connection.
      step = "failed";
    } finally {
      sending = false;
    }
  }
</script>

{#if step === "sent"}
  <SentPage {onclose} />
{:else if step === "failed"}
  <PanelHeader title="Couldn’t send it" detail={target.name} {onclose} />
  <Notice
    icon="offline"
    title="Your answers are still here"
    detail="Check your connection, then try again."
  />
  <div class="pair">
    <Button disabled={sending} onclick={() => void send()}>
      {#snippet icon()}<DesignIcon name="retry" />{/snippet}
      {sending ? "Sending…" : "Try again"}
    </Button>
    <Button kind="secondary" onclick={() => (step = "form")}>
      {#snippet icon()}<DesignIcon name="back" />{/snippet}
      Go back
    </Button>
  </div>
{:else}
  <PanelHeader
    title={TITLES[target.kind]}
    detail={target.detail ?? target.name}
    onback={back}
    {onclose}
  />
  <form onsubmit={send}>
    {#if target.kind === "hours"}
      <fieldset>
        <legend>Which days?</legend>
        <div class="days">
          {#each DAYS as [short, full], index (full)}
            <Chip
              active={days[index] ?? false}
              aria-label={full}
              onclick={() => (days[index] = !days[index])}
            >
              {short}
            </Chip>
          {/each}
        </div>
      </fieldset>
      <div class="pair">
        <Field label="Opens" type="time" bind:value={opens} />
        <Field label="Closes" type="time" bind:value={closes} />
      </div>
      <Field
        label="How do you know? (optional)"
        placeholder="Like “it’s on the door”"
        maxlength={300}
        bind:value={how}
      />
    {:else if target.kind === "comfort"}
      <fieldset>
        <legend>Pick only what you’ve seen</legend>
        <div class="chips">
          {#each CR_FACILITIES as item (item.slug)}
            {@const on = facilities.includes(item.slug)}
            <Chip
              active={on}
              onclick={() =>
                (facilities = sanitizeCrFacilities(
                  on
                    ? facilities.filter((slug) => slug !== item.slug)
                    : [...facilities, item.slug],
                ))}
            >
              {item.label}
            </Chip>
          {/each}
        </div>
      </fieldset>
    {:else if target.kind === "directions"}
      <fieldset>
        <legend>Which floor?</legend>
        <div class="chips">
          {#each FLOORS as option (option)}
            <Chip active={floor === option} onclick={() => (floor = option)}>
              {option}
            </Chip>
          {/each}
        </div>
      </fieldset>
      <Field
        label="How do you get there from the main door?"
        placeholder="Turn left, then…"
        rows={3}
        maxlength={400}
        bind:value={directions}
      />
    {:else if target.kind === "class-room"}
      <Field
        label="Room code"
        placeholder={`Like ${target.guess ?? "PSLH A"}`}
        maxlength={64}
        autocomplete="off"
        bind:value={roomCode}
      />
      <Field
        label="How do you know? (optional)"
        placeholder="Like “our prof told us”"
        maxlength={300}
        bind:value={how}
      />
    {:else if photo}
      <img src={photoUrl} alt="Your pick" />
      <div class="file">
        <p><strong>{photo.name}</strong>{inMb(photo.size)}</p>
        <Button kind="soft" size="small" onclick={() => (photo = null)}>
          Remove
        </Button>
      </div>
    {:else}
      {#if tooBig}
        <Notice
          icon="info"
          title="That photo is too big"
          detail={`It’s ${inMb(tooBig)}. Pick one that’s ${maxMb} MB or smaller.`}
        />
      {/if}
      <div class="drop">
        <DesignIcon name="image" size={28} />
        <strong>The front of the building works best</strong>
        <div>
          <label>
            Choose
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onchange={pickPhoto}
            />
          </label>
          <label class="camera">
            Take a photo
            <input
              type="file"
              accept="image/*"
              capture="environment"
              onchange={pickPhoto}
            />
          </label>
        </div>
        <small>Up to {maxMb} MB</small>
      </div>
      {#if !tooBig}
        <Notice
          icon="info"
          title="Only photos you took yourself"
          detail="Try not to show faces up close."
        />
      {/if}
    {/if}
    {#if (target.kind !== "photo" || photo) && target.kind !== "hours" && !adminAuthStore.isLoggedIn}
      <Field
        label="Your name (optional)"
        placeholder="So editors can thank you"
        autocomplete="nickname"
        maxlength={32}
        bind:value={name}
      />
    {/if}
    {#if error}<p class="error" role="alert">{error}</p>{/if}
    {#if target.kind !== "photo" || photo}
      <div class="send">
        <Button type="submit" disabled={sending}>
          {#snippet icon()}<DesignIcon name="check" />{/snippet}
          {sending ? "Sending…" : "Send for review"}
        </Button>
        <ProposalLicenseNote />
      </div>
    {/if}
  </form>
{/if}

<style>
  form {
    display: grid;
    gap: 0.75rem;
  }

  legend {
    margin-bottom: 0.5rem;
    font-size: 0.875rem;
    font-weight: 600;
    line-height: 1.3;
  }

  .days {
    display: grid;
    grid-template-columns: repeat(7, minmax(0, 1fr));
    gap: 0.25rem;
  }

  .days > :global(button) {
    min-width: 0;
    padding: 0;
  }

  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }

  .pair {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.5rem;
  }

  .send {
    display: grid;
    gap: 0.5rem;
    text-align: center;
  }

  .error {
    color: var(--theme-danger-text, var(--theme-accent-text));
    font-size: 0.875rem;
    font-weight: 600;
  }

  .drop {
    display: grid;
    justify-items: center;
    gap: 0.625rem;
    padding: 1rem;
    border: 1px dashed var(--theme-text-muted);
    border-radius: var(--radius-xl);
    font-size: 0.875rem;
    line-height: 1.3;
    text-align: center;
  }

  .drop > :global(:first-child) {
    color: var(--theme-accent-text);
  }

  .drop div {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 0.5rem;
  }

  .drop label {
    position: relative;
    display: inline-flex;
    align-items: center;
    height: 2.75rem;
    padding-inline: 0.875rem;
    border-radius: var(--radius-xl);
    background: var(--theme-accent-soft);
    color: var(--theme-accent-text);
    font-weight: 600;
    cursor: pointer;
  }

  .drop label:focus-within {
    outline: 3px solid var(--theme-focus);
  }

  .drop input {
    position: absolute;
    inset: 0;
    opacity: 0;
    cursor: pointer;
  }

  /* A computer has no camera to hold up to a building. */
  @media (hover: hover) and (pointer: fine) {
    .drop .camera {
      display: none;
    }
  }

  small {
    font-size: 0.75rem;
    font-weight: 600;
  }

  strong {
    font-weight: 600;
  }

  img {
    display: block;
    width: 100%;
    height: 9.375rem;
    border-radius: var(--radius-xl);
    background: var(--theme-soft);
    object-fit: cover;
  }

  .file {
    display: flex;
    align-items: center;
    gap: 0.75rem;
  }

  .file p {
    flex: 1;
    min-width: 0;
    color: var(--theme-text-muted);
    font-size: 0.875rem;
  }

  .file strong {
    display: block;
    color: var(--theme-text);
    font-size: 1rem;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>
