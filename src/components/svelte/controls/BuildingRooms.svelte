<script lang="ts">
  import { untrack } from "svelte";
  import type { BuildingClass } from "@lib/local/data/utils";
  import { floorName, roomStatus } from "@lib/room-day";
  import { queryStore } from "@lib/store.svelte";
  import type { RoomData } from "@lib/types";
  import DesignIcon from "@ui/DesignIcon.svelte";
  import Button from "@ui/ui/Button.svelte";
  import Chip from "@ui/ui/Chip.svelte";
  import Row from "@ui/ui/Row.svelte";

  type Props = {
    rooms: RoomData[];
    /** Null while unknown, or on a break, when nothing is on "now". */
    classes: BuildingClass[] | null;
    now: Date;
  };

  let { rooms, classes, now }: Props = $props();

  /** Rows before "See all"; the rest append in place. */
  const FIRST_ROWS = 6;

  let search = $state("");
  let freeOnly = $state(false);
  let showAll = $state(false);
  const listKey = $derived(rooms.map((room) => room.id).join());
  $effect(() => {
    void listKey;
    untrack(() => {
      search = "";
      freeOnly = false;
      showAll = false;
    });
  });

  const rows = $derived(
    [...rooms]
      .sort((a, b) =>
        a.code.localeCompare(b.code, undefined, { numeric: true }),
      )
      .map((room) => ({
        room,
        status:
          classes &&
          roomStatus(
            classes.filter((row) => row.roomId === room.id),
            now,
          ),
      })),
  );
  // Longest free first.
  const free = $derived(
    rows
      .filter((row) => row.status && !row.status.busy)
      .sort((a, b) => (b.status?.nextStart ?? 0) - (a.status?.nextStart ?? 0)),
  );
  const needle = $derived(search.trim().toLowerCase());
  const matches = $derived(
    (freeOnly ? free : rows).filter(({ room }) =>
      `${room.code} ${room.fullName ?? ""}`.toLowerCase().includes(needle),
    ),
  );
  // While searching every match shows: one behind "See all" looks missing.
  const visible = $derived(
    showAll || needle ? matches : matches.slice(0, FIRST_ROWS),
  );

  function openRoom(code: string) {
    queryStore.updateQuery({ type: "result", category: "room", value: code });
    queryStore.inputValue = code;
  }
</script>

{#if rooms.length > FIRST_ROWS}
  <label class="search">
    <DesignIcon name="search" />
    <input
      type="search"
      placeholder="Find a room here"
      aria-label="Find a room here"
      autocomplete="off"
      bind:value={search}
    />
  </label>
{/if}
{#if classes}
  <div class="filters" role="group" aria-label="Show">
    <Chip active={!freeOnly} onclick={() => (freeOnly = false)}>
      All rooms, {rooms.length}
    </Chip>
    <Chip active={freeOnly} onclick={() => (freeOnly = true)}>
      No class now, {free.length}
    </Chip>
  </div>
{/if}
{#if visible.length > 0}
  <ul aria-label="Rooms">
    {#each visible as { room, status } (room.id)}
      <Row
        title={room.code}
        detail={status?.title ?? room.fullName ?? undefined}
        onclick={() => openRoom(room.code)}
      >
        {#snippet trailing()}
          {#if room.floor != null}
            <span class="floor">{floorName(room.floor)}</span>
          {/if}
        {/snippet}
      </Row>
    {/each}
  </ul>
{:else}
  <p class="note" role="status">
    {needle
      ? `No room matches “${search.trim()}”.`
      : freeOnly
        ? "Every room has a class right now."
        : "No rooms listed for this building yet."}
  </p>
{/if}
{#if matches.length > visible.length}
  <Button kind="secondary" onclick={() => (showAll = true)}>
    {#snippet icon()}<DesignIcon name="list" />{/snippet}
    See all {matches.length} rooms
  </Button>
{/if}
{#if classes}
  <p class="note">
    From class schedules only. A room may still be used for other things.
  </p>
{/if}

<style>
  .search {
    display: flex;
    align-items: center;
    gap: 0.625rem;
    box-sizing: border-box;
    height: 3rem;
    padding: 0 1rem;
    border: 1px solid var(--theme-line);
    border-radius: var(--radius-full);
    color: var(--theme-accent-text);
  }

  .search:focus-within {
    outline: 2px solid var(--theme-focus);
  }

  input {
    flex: 1;
    min-width: 0;
    border: 0;
    outline: none;
    background: none;
    color: var(--theme-text);
    font-size: 1rem;
  }

  input::placeholder {
    color: var(--theme-text-muted);
  }

  .filters {
    display: flex;
    flex-wrap: wrap;
    gap: 0.375rem;
  }

  .floor,
  .note {
    color: var(--theme-text-muted);
    font-size: 0.875rem;
    line-height: 1.4;
  }

  .floor {
    flex-shrink: 0;
  }
</style>
