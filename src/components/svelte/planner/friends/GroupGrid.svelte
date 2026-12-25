<script lang="ts">
  import { formatMinutesRange } from "@lib/planner/format";
  import {
    CELL_MIN,
    GRID_FROM,
    GRID_TO,
    windowsAt,
    type BestWindow,
    type Busy,
  } from "@lib/planner/friends";
  import type { GroupBlock } from "@lib/planner/group-view";

  type Props = {
    counts: number[][];
    total: number;
    mine?: GroupBlock[];
    preview?: Busy[];
    highlight?: Pick<BestWindow, "dayIndex" | "startMin" | "endMin"> | null;
    onPick?: (dayIndex: number, startMin: number) => void;
  };
  const {
    counts,
    total,
    mine = [],
    preview = [],
    highlight = null,
    onPick,
  }: Props = $props();

  const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const HOURS = Array.from({ length: (GRID_TO - GRID_FROM) / 60 }, (_, i) => {
    const hour = GRID_FROM / 60 + i;
    return `${hour % 12 || 12}-${(hour + 1) % 12 || 12}`;
  });

  const days = $derived(counts.length);
  const everyone = $derived(total > 0 ? windowsAt(counts, total) : []);
  const step = (free: number) =>
    free === 0
      ? 0
      : free === total
        ? 4
        : Math.min(3, Math.ceil((free / total) * 3));
  const rowOf = (min: number) => Math.floor((min - GRID_FROM) / CELL_MIN) + 2;
  const rowEnd = (min: number) => Math.ceil((min - GRID_FROM) / CELL_MIN) + 2;
  const label = $derived(
    everyone.length
      ? `Everyone is free ${everyone
          .slice(0, 3)
          .map(
            (w) =>
              `${DAYS[w.dayIndex]} ${formatMinutesRange(w.startMin, w.endMin)}`,
          )
          .join(", ")}`
      : "Week grid, greener where more people are free",
  );
</script>

<div class="group-grid" style:--days={days} role="group" aria-label={label}>
  <div class="group-grid__corner"></div>
  {#each DAYS.slice(0, days) as day, d (day)}
    <div class="group-grid__day" style:grid-column={d + 2}>{day}</div>
  {/each}
  {#each HOURS as hour, i (hour)}
    <div class="group-grid__hour" style:grid-row="{i * 2 + 2} / span 2">
      {hour}
    </div>
  {/each}
  {#each counts as cells, d (d)}
    {#each cells as free, c (c)}
      <button
        type="button"
        tabindex="-1"
        class="group-grid__cell"
        aria-label="{DAYS[d]} {formatMinutesRange(
          GRID_FROM + c * CELL_MIN,
          GRID_FROM + (c + 1) * CELL_MIN,
        ).replace('–', ' to ')}, {free} of {total} free"
        onclick={() => onPick?.(d, GRID_FROM + c * CELL_MIN)}
        data-step={step(free)}
        data-hour={c % 2 === 0}
        style:grid-row={c + 2}
        style:grid-column={d + 2}
      ></button>
    {/each}
  {/each}
  {#each everyone as run (`${run.dayIndex}-${run.startMin}`)}
    <div
      class="group-grid__all"
      style:grid-column={run.dayIndex + 2}
      style:grid-row="{rowOf(run.startMin)} / {rowEnd(run.endMin)}"
    >
      {#if run.endMin - run.startMin >= 60}All free{/if}
    </div>
  {/each}
  {#each mine as block, i (i)}
    <div
      class="group-grid__mine"
      style:grid-column={block.dayIndex + 2}
      style:grid-row="{rowOf(block.startMin)} / {rowEnd(block.endMin)}"
    >
      {block.courseCode ?? ""}
    </div>
  {/each}
  {#each preview as block, i (`p-${i}`)}
    <div
      class="group-grid__preview"
      style:grid-column={block.dayIndex + 2}
      style:grid-row="{rowOf(block.startMin)} / {rowEnd(block.endMin)}"
    ></div>
  {/each}
  {#if highlight}
    <div
      class="group-grid__pick"
      style:grid-column={highlight.dayIndex + 2}
      style:grid-row="{rowOf(highlight.startMin)} / {rowEnd(highlight.endMin)}"
    ></div>
  {/if}
</div>

<style>
  .group-grid {
    --heat-1: 10%;
    --heat-2: 20%;
    --heat-3: 32%;
    --heat-all: 66%;
    display: grid;
    grid-template-columns: 2.5rem repeat(var(--days), minmax(0, 1fr));
    grid-template-rows: 2rem repeat(24, 1.125rem);
    padding: 0 0.75rem 0 0.25rem;
    font-size: 0.6875rem;
    color: var(--color-muted);
  }

  :global(:root[data-theme="dark"]) .group-grid {
    --heat-1: 7%;
    --heat-2: 14%;
    --heat-3: 22%;
    --heat-all: 40%;
  }

  .group-grid__day {
    grid-row: 1;
    display: grid;
    place-items: center;
    font-size: 0.75rem;
    font-weight: 600;
    color: var(--color-ink);
  }

  .group-grid__hour {
    display: flex;
    justify-content: flex-end;
    padding-right: 0.375rem;
    font-variant-numeric: tabular-nums;
    line-height: 1;
    transform: translateY(-0.3em);
  }

  .group-grid__cell {
    padding: 0;
    border: 0;
    cursor: pointer;
    border-left: 1px solid var(--color-border);
    min-width: 0;
  }

  .group-grid__cell[data-hour="true"] {
    border-top: 1px solid var(--color-border);
  }

  .group-grid__cell[data-step="1"] {
    background: color-mix(in srgb, var(--color-ok) var(--heat-1), transparent);
  }

  .group-grid__cell[data-step="2"] {
    background: color-mix(in srgb, var(--color-ok) var(--heat-2), transparent);
  }

  .group-grid__cell[data-step="3"] {
    background: color-mix(in srgb, var(--color-ok) var(--heat-3), transparent);
  }

  .group-grid__cell[data-step="4"] {
    background: color-mix(
      in srgb,
      var(--color-ok) var(--heat-all),
      transparent
    );
  }

  .group-grid__all {
    display: flex;
    align-items: flex-start;
    justify-content: center;
    padding-top: 0.125rem;
    outline: 1.5px solid var(--color-ok);
    outline-offset: -1.5px;
    border-radius: 0.25rem;
    color: var(--color-ink);
    font-weight: 600;
    pointer-events: none;
  }

  .group-grid__mine {
    margin: 1px 2px;
    padding: 1px 3px;
    overflow: hidden;
    border: 1px solid var(--color-ink);
    border-radius: 0.25rem;
    color: var(--color-ink);
    white-space: nowrap;
    pointer-events: none;
  }

  .group-grid__preview {
    margin: 1px;
    outline: 2px dashed var(--theme-accent-fill, #7b1113);
    outline-offset: -2px;
    border-radius: 0.25rem;
    background: color-mix(
      in srgb,
      var(--theme-accent-fill, #7b1113) 14%,
      transparent
    );
    pointer-events: none;
  }

  .group-grid__pick {
    outline: 2px solid var(--color-ink);
    outline-offset: -2px;
    border-radius: 0.25rem;
    pointer-events: none;
  }
</style>
