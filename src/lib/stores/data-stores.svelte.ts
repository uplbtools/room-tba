import {
  getJSONFetch,
  getBuildingIdsWithClasses,
  getLocalClassesForRoom,
  getLocalRoomByCode,
} from "../local/data/utils.js";
import { parseTermIdFromSearch, syncTermQueryParam } from "../term-url.js";
import {
  resolveDefaultTermFromList,
  resolveInitialTermId,
  resolvePlannerDefaultTerm,
} from "../term-calendar.js";
import type { ClassMapValue, TermWithCount } from "@lib/types";
import { ACTIVE_TERM_LS_KEY } from "./store-types.js";

export class TermStore {
  terms = $state<TermWithCount[]>([]);
  /** Term from ?term, localStorage or the picker. Null means no pick. */
  pickedTermId = $state<number | null>(null);
  loaded = $state(false);
  private _init: Promise<void> | null = null;

  constructor(private isPlannerOpen: () => boolean = () => false) {}

  visitorDefaultTermId = $derived(
    resolveDefaultTermFromList(this.terms)?.id ?? null,
  );

  plannerDefaultTermId = $derived(
    resolvePlannerDefaultTerm(this.terms)?.id ?? null,
  );

  /** Default for the current screen. URLs omit ?term when it matches. */
  defaultTermId = $derived.by(() =>
    this.isPlannerOpen()
      ? this.plannerDefaultTermId
      : this.visitorDefaultTermId,
  );

  get activeTermId(): number | null {
    return this.pickedTermId ?? this.defaultTermId;
  }

  set activeTermId(id: number | null) {
    this.pickedTermId = id;
  }

  activeTerm = $derived(
    this.terms.find((t) => t.id === this.activeTermId) ?? null,
  );

  init = () => (this._init ??= this.load());

  private load = async () => {
    try {
      const terms = await getJSONFetch<TermWithCount[]>("/api/terms");
      this.terms = terms;

      const fromUrl =
        typeof window !== "undefined"
          ? parseTermIdFromSearch(window.location.search)
          : null;

      const storedRaw = localStorage.getItem(ACTIVE_TERM_LS_KEY);
      const stored = storedRaw !== null ? Number(storedRaw) : NaN;
      const storedId = Number.isFinite(stored) ? stored : null;

      const resolved = resolveInitialTermId(terms, {
        fromUrl,
        storedId,
      });
      const picked =
        resolved !== null && (resolved === fromUrl || resolved === storedId)
          ? resolved
          : null;
      this.pickedTermId = picked;
      this.loaded = true;

      syncTermQueryParam(picked, this.defaultTermId);

      if (storedId !== null && storedId !== picked) {
        try {
          if (picked === null) localStorage.removeItem(ACTIVE_TERM_LS_KEY);
          else localStorage.setItem(ACTIVE_TERM_LS_KEY, String(picked));
        } catch {
          // ignore storage failures
        }
      }
    } catch (e) {
      console.error("Failed to load terms:", e);
    }
  };

  /**
   * Refetch the term list in an open tab, so a new term shows up. `version`
   * goes in the URL to skip the edge cache.
   */
  refresh = async (version: string) => {
    if (!this.loaded) return;
    try {
      const terms = await getJSONFetch<TermWithCount[]>(
        `/api/terms?v=${encodeURIComponent(version)}`,
      );
      if (!Array.isArray(terms)) return;
      this.terms = terms;
      if (
        this.pickedTermId !== null &&
        !terms.some((term) => term.id === this.pickedTermId)
      ) {
        this.pickedTermId = null;
      }
    } catch (e) {
      console.error("Failed to refresh terms:", e);
    }
  };

  applyFromUrl = () => {
    if (typeof window === "undefined" || !this.loaded) return;
    const fromUrl = parseTermIdFromSearch(window.location.search);
    if (fromUrl !== null && this.terms.some((term) => term.id === fromUrl)) {
      this.pickedTermId = fromUrl;
      try {
        localStorage.setItem(ACTIVE_TERM_LS_KEY, String(fromUrl));
      } catch {
        // ignore storage failures
      }
    }
  };

  setTerm = (id: number) => {
    this.pickedTermId = id;
    try {
      localStorage.setItem(ACTIVE_TERM_LS_KEY, String(id));
    } catch {
      // localStorage may be unavailable (private mode); selection still works
      // for the current session.
    }
    syncTermQueryParam(id, this.defaultTermId);
  };
}

export class RoomClassesStore {
  classes = $state<ClassMapValue[]>([]);
  loading = $state(false);
  private _cache = new Map<string, ClassMapValue[]>();
  private _requestKey: string | null = null;

  load = async (roomCode: string, termId: number | null) => {
    if (termId == null) {
      this.clear();
      this.loading = false;
      return;
    }
    const key = `${roomCode}::${termId}`;
    this._requestKey = key;

    const cached = this._cache.get(key);
    if (cached) {
      this.classes = cached;
      this.loading = false;
      return;
    }

    // Before the local lookup too: opening the local database can take
    // seconds, and "No classes listed" meanwhile would be a wrong answer.
    this.classes = [];
    this.loading = true;

    // Cache-first (#415): paint PGlite rows immediately, then refresh from API.
    // Room schedules stay room-scoped — do not hydrate LEC/LAB siblings from
    // other rooms (see AGENTS.md / cadf0843).
    const local = await getLocalClassesForRoom(roomCode, termId);
    if (local !== null) {
      this.loading = local.length === 0;
      if (local.length > 0) {
        this._cache.set(key, local);
        if (this._requestKey === key) {
          this.classes = local;
          this.loading = false;
        }
        void this.#refreshFromApi(roomCode, termId, key);
        return;
      }
    }

    this.loading = true;
    try {
      const data = await this.#fetchRoomClasses(roomCode, termId);
      this._cache.set(key, data);
      if (this._requestKey === key) this.classes = data;
    } catch (e) {
      console.error("Failed to load room classes:", e);
      if (this._requestKey === key) this.classes = [];
    } finally {
      if (this._requestKey === key) this.loading = false;
    }
  };

  #fetchRoomClasses = async (
    roomCode: string,
    termId: number,
  ): Promise<ClassMapValue[]> => {
    const params = new URLSearchParams({
      room_code: roomCode,
      term_id: String(termId),
    });
    return getJSONFetch<ClassMapValue[]>(`/api/classes?${params.toString()}`);
  };

  #refreshFromApi = async (roomCode: string, termId: number, key: string) => {
    try {
      const data = await this.#fetchRoomClasses(roomCode, termId);
      this._cache.set(key, data);
      if (this._requestKey === key) this.classes = data;
    } catch {
      // Keep PGlite rows on background refresh failure.
    }
  };

  clear = () => {
    this.classes = [];
    this._requestKey = null;
  };
}

/**
 * Building ids that host classes for the active term. Powers the dual-role
 * filter: an admin building that also hosts classes surfaces under both the
 * "Administrative" and "Class" building filters. Reload on term change and
 * after an offline sync so the set stays current.
 */
export class ClassVenuesStore {
  buildingIdsWithClasses = $state<Set<number>>(new Set());
  private _requestId = 0;

  load = async (termId: number | null) => {
    const requestId = ++this._requestId;
    try {
      const set = await getBuildingIdsWithClasses(termId);
      // Ignore stale responses if a newer load started meanwhile.
      if (requestId === this._requestId) this.buildingIdsWithClasses = set;
    } catch (e) {
      console.error("Failed to load class venues:", e);
    }
  };
}

/** Distinct, normalized room codes from planner sections. TBA rooms (null)
 * are dropped — they have no building to highlight. */
export function plannerRoomCodes(
  sections: { roomCode: string | null }[],
): string[] {
  return [
    ...new Set(
      sections
        .map((section) => section.roomCode?.trim().toUpperCase())
        .filter((code): code is string => !!code),
    ),
  ];
}

/**
 * Building ids for the rooms in the user's active planner plan. Powers the
 * "My classes" map highlight: planner sections carry room codes; each code
 * resolves to its building via PGlite first, then the rooms API — the same
 * room→building path ScheduleRouteStore uses for schedule routing.
 */
export class PlannerBuildingsStore {
  buildingIds = $state<Set<number>>(new Set());
  private _cache = new Map<string, number | null>();
  private _requestId = 0;

  load = async (roomCodes: string[]) => {
    const requestId = ++this._requestId;
    const ids = await Promise.all(
      roomCodes.map((code) => this.#resolveBuildingId(code)),
    );
    // Ignore stale responses if a newer load started meanwhile.
    if (requestId !== this._requestId) return;
    this.buildingIds = new Set(ids.filter((id): id is number => id !== null));
  };

  #resolveBuildingId = async (roomCode: string): Promise<number | null> => {
    const cached = this._cache.get(roomCode);
    if (cached !== undefined) return cached;
    let buildingId: number | null = null;
    try {
      const local = await getLocalRoomByCode(roomCode);
      const room =
        local ??
        (
          await getJSONFetch<{ data: { buildingId: number | null } | null }>(
            `/api/rooms?code=${encodeURIComponent(roomCode)}`,
          )
        ).data;
      buildingId = room?.buildingId ?? null;
    } catch (e) {
      console.error(`Failed to resolve building for room ${roomCode}:`, e);
      // Do not cache failures — a later load (e.g. back online) can retry.
      return null;
    }
    this._cache.set(roomCode, buildingId);
    return buildingId;
  };
}
