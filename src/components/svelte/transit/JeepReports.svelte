<script lang="ts">
  import type { JeepneyRoute } from "@constants/jeepney-routes";
  import { onlineStatus } from "@lib/stores/online-status.svelte";
  import { locationStore } from "@lib/store.svelte";
  import { type RouteAtStop, routeDirections } from "@lib/transit-direction";
  import { routeDisplay } from "@lib/transit-display";
  import {
    frequencyText,
    type JeepReport,
    lastReportText,
    NO_RECENT_REPORTS,
    recentFullReports,
    REPORT_COOLDOWN_MS,
    type ReportDirection,
    reportTimesFor,
    summarizeReports,
    transitStopKey,
  } from "@lib/transit-reports";
  import {
    CROWDING_ESTIMATE_NOTE,
    CROWDING_REPORTS_NOTE,
    crowdingHint,
  } from "@lib/transit-crowding";
  import {
    fetchStopPeaks,
    fetchStopReports,
    postJeepReport,
    type StopPeaksResponse,
  } from "@lib/transit-reports-client";
  import { getTransitRoutePath } from "@lib/transit-urls";
  import Button from "@ui/ui/Button.svelte";
  import Notice from "@ui/ui/Notice.svelte";
  import RouteBadge from "./RouteBadge.svelte";

  type Props = {
    /** Routes serving this kerb (from `routesAtStop`), the open one first. */
    entries: RouteAtStop[];
    onroute: (event: MouseEvent, routeId: string) => void;
  };

  let { entries, onroute }: Props = $props();

  /** One way of one route: a Kaliwa and a Kanan jeep are different jeeps. */
  type JeepRow = {
    key: string;
    routeId: string;
    name: string;
    route: JeepneyRoute;
    stopKey: string;
    direction: ReportDirection | null;
    directionLabel: string | null;
  };

  // Two-way routes get a row per direction: a Kaliwa and a Kanan jeep are
  // different jeeps, with their own gaps.
  const rows = $derived(
    entries.flatMap((entry): JeepRow[] => {
      const stop = entry.route.stops[entry.stopIndex];
      if (!stop) return [];
      const base = {
        routeId: entry.route.id,
        name: routeDisplay(entry.route).title,
        route: entry.route,
        stopKey: transitStopKey(stop),
      };
      const directions = routeDirections(entry.route.id);
      if (!directions) {
        return [
          { ...base, key: base.routeId, direction: null, directionLabel: null },
        ];
      }
      return (["forward", "reverse"] as const).map((direction) => ({
        ...base,
        key: `${base.routeId}:${direction}`,
        direction,
        directionLabel: directions[direction].label,
      }));
    }),
  );

  const stopKeys = $derived([...new Set(rows.map((row) => row.stopKey))]);
  const stopKeysSignature = $derived(stopKeys.join("|"));

  /** Null until loaded, and on failure: then no status line is shown. */
  let reports = $state<JeepReport[] | null>(null);
  let skewMs = $state(0);
  let peaks = $state<StopPeaksResponse | null>(null);
  let now = $state(Date.now());
  /** This device's taps, so buttons rest for the cooldown. */
  let sent = $state<Record<string, { at: number; full: boolean }>>({});
  let pending = $state<string | null>(null);
  let message = $state<{ key: string; text: string; error: boolean } | null>(
    null,
  );
  let loadToken = 0;

  async function loadReports(keys: string[]) {
    const token = ++loadToken;
    const result = await fetchStopReports(keys);
    if (token !== loadToken) return;
    reports = result?.reports ?? null;
    if (result) skewMs = result.skewMs;
  }

  $effect(() => {
    const keys = stopKeysSignature ? stopKeysSignature.split("|") : [];
    reports = null;
    message = null;
    if (keys.length === 0) return;
    void loadReports(keys);
    const poll = setInterval(() => void loadReports(keys), 60_000);
    return () => {
      clearInterval(poll);
      loadToken++;
    };
  });

  // Peaks are per kerb; the open route's stop stands in for it.
  $effect(() => {
    const key = stopKeysSignature.split("|")[0];
    peaks = null;
    if (!key) return;
    let cancelled = false;
    void fetchStopPeaks(key).then((result) => {
      if (!cancelled) peaks = result;
    });
    return () => {
      cancelled = true;
    };
  });

  $effect(() => {
    const tick = setInterval(() => {
      now = Date.now();
    }, 30_000);
    return () => clearInterval(tick);
  });

  const clock = $derived(now + skewMs);

  const hint = $derived(
    crowdingHint({
      now: clock,
      peaks: peaks?.peaks ?? [],
      termWindow: peaks?.termWindow ?? null,
      fullReports: reports ? recentFullReports(reports, clock) : 0,
    }),
  );

  function statusFor(row: JeepRow) {
    if (!reports) return null;
    const summary = summarizeReports(
      reportTimesFor(reports, row.routeId, row.stopKey, row.direction),
      clock,
    );
    const full = reports.some(
      (r) =>
        r.full &&
        r.routeId === row.routeId &&
        r.stopKey === row.stopKey &&
        (r.direction ?? null) === row.direction &&
        Date.parse(r.at) === summary.lastAt,
    );
    return [
      `${lastReportText(summary, clock)}${full ? ", full" : ""}`,
      frequencyText(summary),
    ]
      .filter(Boolean)
      .join("\n");
  }

  function coolingDown(row: JeepRow, full: boolean) {
    const tap = sent[row.key];
    if (!tap || now - tap.at >= REPORT_COOLDOWN_MS) return false;
    return full ? tap.full : true;
  }

  function rowLabel(row: JeepRow) {
    return row.directionLabel ? `${row.name} (${row.directionLabel})` : row.name;
  }

  async function report(row: JeepRow, full: boolean) {
    pending = `${row.key}:${full}`;
    message = null;
    const coords = locationStore.coords;
    const result = await postJeepReport({
      routeId: row.routeId,
      stopKey: row.stopKey,
      direction: row.direction,
      full,
      location: coords ? { lon: coords[0], lat: coords[1] } : null,
    });
    pending = null;
    if (!result.ok) {
      message = { key: row.key, text: result.error, error: true };
      return;
    }
    const previous = sent[row.key];
    const fresh = !previous || Date.now() - previous.at >= REPORT_COOLDOWN_MS;
    now = Date.now();
    sent[row.key] = {
      at: fresh ? now : previous.at,
      full: full || (!fresh && previous.full),
    };
    message = {
      key: row.key,
      text: full ? "Thanks, marked as full." : "Thanks, we got your report.",
      error: false,
    };
    void loadReports(stopKeys);
  }

  const anyReport = $derived(
    rows.some((row) => {
      const status = statusFor(row);
      return status !== null && !status.startsWith(NO_RECENT_REPORTS);
    }),
  );
</script>

{#if rows.length > 0}
  {#if !onlineStatus.online}
    <Notice
      icon="offline"
      title="You’re offline, so no rider reports"
      detail="You can still see routes and stops."
    />
  {:else if hint}
    <Notice
      icon="you-line"
      warn
      title={hint.text}
      detail={hint.source === "reports"
        ? CROWDING_REPORTS_NOTE
        : CROWDING_ESTIMATE_NOTE}
    />
  {/if}
  <ul aria-label="Jeeps at this stop">
    {#each rows as row (row.key)}
      {@const status = statusFor(row)}
      <li>
        <RouteBadge route={row.route} />
        <div>
          <a
            href={getTransitRoutePath(row.routeId)}
            onclick={(event) => onroute(event, row.routeId)}
          >
            {row.directionLabel ?? row.name}
          </a>
          {#if message?.key === row.key}
            <p class:error={message.error} role={message.error ? "alert" : "status"}>
              {message.text}
            </p>
          {:else if status}
            <p>{status}</p>
          {/if}
        </div>
        {#if onlineStatus.online}
          {#if !coolingDown(row, false)}
            <Button
              kind="soft"
              size="small"
              aria-label={`Jeep is here: ${rowLabel(row)}`}
              disabled={pending !== null}
              onclick={() => report(row, false)}
            >
              Jeep is here
            </Button>
          {:else if !coolingDown(row, true)}
            <!-- One tap first; only then ask the follow-up. -->
            <Button
              kind="soft"
              size="small"
              aria-label={`It was full: ${rowLabel(row)}`}
              disabled={pending !== null}
              onclick={() => report(row, true)}
            >
              It was full
            </Button>
          {/if}
        {/if}
      </li>
    {/each}
  </ul>
  {#if onlineStatus.online}
    <p>
      {anyReport
        ? "Reported by riders. This isn’t live tracking."
        : "See one pass? Tap it so the next rider knows."}
    </p>
  {/if}
{/if}

<style>
  li {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    min-height: 3.75rem;
    padding-block: 0.5rem;
    box-sizing: border-box;
  }

  li:not(:last-child) {
    border-bottom: 1px solid var(--theme-line);
  }

  div {
    flex: 1;
    min-width: 0;
  }

  a {
    font-weight: 600;
    line-height: 1.3;
  }

  a:hover {
    text-decoration: underline;
  }

  a:focus-visible {
    outline: 3px solid var(--theme-focus);
  }

  p {
    color: var(--theme-text-muted);
    font-size: 0.875rem;
    line-height: 1.4;
    white-space: pre-line;
  }

  .error {
    color: var(--theme-accent-text);
  }
</style>
