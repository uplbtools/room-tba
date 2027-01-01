import type {
  ProposalCreateType,
  ProposalEntityType,
} from "@lib/services/proposal-service";
import { FIELD_LABELS } from "./diff";
import {
  validateSubmitterName,
  validateSubmitterNote,
} from "@constants/proposals";
import type { RoomData } from "@lib/types";
import { ensureContributorId } from "@lib/contributors/contributor-id";
import {
  isOpenProposalStatus,
  type PendingProposalRow,
} from "./pending-proposals";

export type StoredProposalRef = {
  id: number;
  entityType: ProposalEntityType;
  entityId: number;
  status: string;
  /** Owner token from submit: proves an anonymous author to the server when
   * withdrawing, revising or adding a photo. Never shown in the UI. */
  token?: string;
  /** When this browser sent it. */
  sentAt?: number;
};

const STORAGE_KEY = "room-tba-proposal-refs";

export function readStoredProposals(): StoredProposalRef[] {
  if (typeof localStorage === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = JSON.parse(raw ?? "[]") as StoredProposalRef[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function rememberProposal(ref: StoredProposalRef) {
  const all = readStoredProposals();
  // A revise response carries no token; keep the one from the first submit.
  const token = ref.token ?? all.find((item) => item.id === ref.id)?.token;
  const existing = all.filter((item) => item.id !== ref.id);
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify([
      { ...ref, sentAt: Date.now(), ...(token ? { token } : {}) },
      ...existing,
    ]),
  );
}

/** Owner token saved for a proposal this browser submitted, if any. */
export function getStoredProposalToken(id: number): string | undefined {
  return readStoredProposals().find((item) => item.id === id)?.token;
}

export function removeStoredProposal(id: number) {
  if (typeof localStorage === "undefined") return;
  const next = readStoredProposals().filter((item) => item.id !== id);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
}

export function updateStoredProposalStatus(id: number, status: string) {
  const refs = readStoredProposals();
  const index = refs.findIndex((item) => item.id === id);
  if (index === -1) return;
  refs[index] = { ...refs[index]!, status };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(refs));
}

export function getStoredProposalForEntity(
  entityType: ProposalEntityType,
  entityId: number,
): StoredProposalRef | null {
  return (
    readStoredProposals().find(
      (item) =>
        item.entityType === entityType &&
        item.entityId === entityId &&
        ["pending", "needs_changes"].includes(item.status),
    ) ?? null
  );
}

export function getStoredPendingCreateProposal(
  entityType: ProposalCreateType,
): StoredProposalRef | null {
  return getStoredProposalForEntity(entityType, 0);
}

export type PublicProposalSummary = {
  id: number;
  entityType: string;
  entityLabel: string;
  status: string;
  adminNote: string | null;
};

export async function fetchPublicProposalSummary(
  proposalId: number,
): Promise<PublicProposalSummary | null> {
  const res = await fetch(`/api/proposals/${proposalId}`, {
    credentials: "same-origin",
  });
  if (!res.ok) return null;
  const data = (await res.json().catch(() => ({}))) as {
    proposal?: PublicProposalSummary;
  };
  return data.proposal ?? null;
}

export async function loadOpenPendingProposals(options?: {
  preferServer?: boolean;
}): Promise<PendingProposalRow[]> {
  if (options?.preferServer && typeof fetch !== "undefined") {
    try {
      const res = await fetch("/api/proposals/mine", {
        credentials: "same-origin",
      });
      if (res.ok) {
        const data = (await res.json()) as {
          proposals?: Array<{
            id: number;
            entityType: string;
            entityId: number;
            status: string;
            entityLabel?: string;
            adminNote?: string | null;
            createdAt?: string;
          }>;
        };
        return (data.proposals ?? [])
          .filter((p) => isOpenProposalStatus(p.status))
          .map(
            (p) =>
              ({
                id: p.id,
                entityType: p.entityType,
                entityId: p.entityId,
                status: p.status,
                entityLabel: p.entityLabel ?? `${p.entityType} #${p.id}`,
                adminNote: p.adminNote ?? null,
                ...(p.createdAt ? { sentAt: Date.parse(p.createdAt) } : {}),
              }) satisfies PendingProposalRow,
          );
      }
    } catch {
      // fall through to localStorage
    }
  }

  const open = readStoredProposals().filter((ref) =>
    isOpenProposalStatus(ref.status),
  );
  const rows = await readProposalRows(open);
  return rows.filter((row) => isOpenProposalStatus(row.status));
}

/** Sent from this browser and since approved. */
export async function loadApprovedProposals(): Promise<PendingProposalRow[]> {
  const rows = await readProposalRows(
    readStoredProposals().filter((ref) => ref.status !== "withdrawn"),
  );
  return rows.filter((row) => row.status === "approved");
}

function readProposalRows(
  refs: StoredProposalRef[],
): Promise<PendingProposalRow[]> {
  return Promise.all(
    refs.map(async (ref) => {
      const summary = await fetchPublicProposalSummary(ref.id);
      return {
        ...ref,
        status: summary?.status ?? ref.status,
        entityLabel: summary?.entityLabel ?? `${ref.entityType} #${ref.id}`,
        adminNote: summary?.adminNote ?? null,
      } satisfies PendingProposalRow;
    }),
  );
}

export function summarizeProposalPatch(
  patch: Record<string, unknown>,
  entityType?: ProposalEntityType,
): string[] {
  if (entityType?.startsWith("create_")) {
    const label = entityType.replace("create_", "");
    const details = summarizeProposalPatch(patch);
    if (entityType === "create_building" && Array.isArray(patch.rooms)) {
      const rooms = patch.rooms as Array<{ roomCode?: string }>;
      const roomLabels = rooms
        .map((room) => room.roomCode?.trim())
        .filter(Boolean);
      if (roomLabels.length > 0) {
        details.push(`Rooms: ${roomLabels.join(", ")}`);
      }
    }
    return [`New ${label}`, ...details];
  }
  if (Array.isArray(patch.locations)) {
    return [`Event map pin / ${patch.locations.length} location(s)`];
  }
  if (
    patch.lat !== undefined &&
    patch.lon !== undefined &&
    Object.keys(patch).length <= 2
  ) {
    return [`Map pin: ${patch.lat}, ${patch.lon}`];
  }
  return Object.entries(patch)
    .filter(([key]) => key !== "rooms")
    .map(([key, value]) => {
      const label = FIELD_LABELS[key] ?? key;
      const rendered =
        typeof value === "string" || typeof value === "number"
          ? String(value)
          : JSON.stringify(value);
      return `${label}: ${rendered}`;
    });
}

type PersistEntityChangeInput = {
  entityType: ProposalEntityType;
  entityId: number;
  baseVersion: number;
  patch: Record<string, unknown>;
  entityLabel: string;
  canPublish: boolean;
  submitterName?: string;
  /** Contributor's message to the reviewer. Ignored when publishing directly. */
  submitterNote?: string;
  proposalId?: number | null;
};

export async function persistEntityChange(
  input: PersistEntityChangeInput,
): Promise<{
  ok: boolean;
  error?: string;
  published?: unknown;
  proposal?: StoredProposalRef;
  latest?: unknown;
  mergeCandidate?: unknown;
  attemptedName?: string;
}> {
  if (input.canPublish) {
    const result = await publishEntityPatch(
      input.entityType,
      input.entityId,
      input.baseVersion,
      input.patch,
    );
    if (!result.ok) {
      return {
        ok: false,
        error: result.error ?? `${input.entityLabel} failed to save.`,
        latest: result.latest,
        mergeCandidate: result.mergeCandidate,
        attemptedName: result.attemptedName,
      };
    }
    return { ok: true, published: result.data };
  }

  const result = await submitEntityProposal({
    entityType: input.entityType,
    entityId: input.entityId,
    baseVersion: input.baseVersion,
    patch: input.patch,
    submitterName: input.submitterName,
    submitterNote: input.submitterNote,
    proposalId: input.proposalId,
  });

  if (!result.ok) {
    return {
      ok: false,
      error:
        result.error ??
        `Proposal for ${input.entityLabel} couldn't be submitted.`,
    };
  }

  return { ok: true, proposal: result.proposal };
}

export function adminPatchPath(
  entityType: ProposalEntityType,
  entityId: number,
): string {
  switch (entityType) {
    case "building":
      return `/api/admin/buildings/${entityId}`;
    case "dorm":
      return `/api/admin/dorms/${entityId}`;
    case "place":
      return `/api/admin/places/${entityId}`;
    case "room":
      return `/api/admin/rooms/${entityId}`;
    case "college":
      return `/api/admin/colleges/${entityId}`;
    case "division":
      return `/api/admin/divisions/${entityId}`;
    case "event":
      return `/api/admin/events/${entityId}`;
    case "event_locations":
      return `/api/admin/events/${entityId}/locations`;
    case "organization":
      return `/api/admin/organizations/${entityId}`;
    case "jeepney_stop":
      return `/api/admin/transit/stops/${entityId}`;
    default:
      return `/api/admin/${entityType}/${entityId}`;
  }
}

export async function publishEntityPatch(
  entityType: ProposalEntityType,
  entityId: number,
  baseVersion: number,
  patch: Record<string, unknown>,
): Promise<{
  ok: boolean;
  error?: string;
  latest?: unknown;
  data?: unknown;
  mergeCandidate?: unknown;
  attemptedName?: string;
}> {
  const body =
    entityType === "event_locations"
      ? { version: baseVersion, locations: patch.locations }
      : { version: baseVersion, ...patch };

  const res = await fetch(adminPatchPath(entityType, entityId), {
    method: "PATCH",
    credentials: "same-origin",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const payload = data as {
      error?: string;
      latest?: unknown;
      mergeCandidate?: unknown;
      attemptedName?: string;
    };
    return {
      ok: false,
      error: payload.error,
      latest: payload.latest,
      mergeCandidate: payload.mergeCandidate,
      attemptedName: payload.attemptedName,
    };
  }
  const payload = data as Record<string, unknown>;
  const entity =
    payload.building ??
    payload.dorm ??
    payload.place ??
    payload.room ??
    payload.college ??
    payload.division ??
    payload.event ??
    payload.organization ??
    payload.stop;
  return { ok: true, data: entity ?? payload };
}

export async function mergeEntityRooms(input: {
  sourceRoomId: number;
  targetRoomId: number;
  sourceVersion: number;
  preferredRoomCode?: string;
}): Promise<{
  ok: boolean;
  error?: string;
  room?: RoomData;
  latest?: RoomData | null;
}> {
  const res = await fetch(`/api/admin/rooms/${input.sourceRoomId}/merge`, {
    method: "POST",
    credentials: "same-origin",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      targetRoomId: input.targetRoomId,
      sourceVersion: input.sourceVersion,
      preferredRoomCode: input.preferredRoomCode,
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    return {
      ok: false,
      error: (data as { error?: string }).error,
      latest: (data as { latest?: RoomData | null }).latest,
    };
  }
  return { ok: true, room: (data as { room?: RoomData }).room };
}

type MergeEntityConfig = {
  path: string;
  targetKey: string;
  responseKey: string;
};

const MERGE_ENTITY_CONFIG: Record<
  Exclude<ProposalEntityType, "event" | "event_locations" | "organization">,
  MergeEntityConfig
> = {
  building: {
    path: "buildings",
    targetKey: "targetBuildingId",
    responseKey: "building",
  },
  college: {
    path: "colleges",
    targetKey: "targetCollegeId",
    responseKey: "college",
  },
  division: {
    path: "divisions",
    targetKey: "targetDivisionId",
    responseKey: "division",
  },
  dorm: {
    path: "dorms",
    targetKey: "targetDormId",
    responseKey: "dorm",
  },
  room: {
    path: "rooms",
    targetKey: "targetRoomId",
    responseKey: "room",
  },
};

export async function mergeEntityRecord(input: {
  entityType: Exclude<
    ProposalEntityType,
    "event" | "event_locations" | "organization"
  >;
  sourceId: number;
  targetId: number;
  sourceVersion: number;
  preferredName?: string;
}): Promise<{
  ok: boolean;
  error?: string;
  entity?: unknown;
  latest?: unknown;
}> {
  const config = MERGE_ENTITY_CONFIG[input.entityType];
  const res = await fetch(`/api/admin/${config.path}/${input.sourceId}/merge`, {
    method: "POST",
    credentials: "same-origin",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      [config.targetKey]: input.targetId,
      sourceVersion: input.sourceVersion,
      preferredName: input.preferredName,
      ...(input.entityType === "room"
        ? { preferredRoomCode: input.preferredName }
        : {}),
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    return {
      ok: false,
      error: (data as { error?: string }).error,
      latest: (data as { latest?: unknown }).latest,
    };
  }
  return {
    ok: true,
    entity: (data as Record<string, unknown>)[config.responseKey],
  };
}

function adminCreatePath(entityType: ProposalCreateType): string {
  switch (entityType) {
    case "create_building":
      return "/api/admin/buildings";
    case "create_room":
      return "/api/admin/rooms";
    case "create_dorm":
      return "/api/admin/dorms";
    case "create_place":
      return "/api/admin/places";
    case "create_college":
      return "/api/admin/colleges";
    case "create_division":
      return "/api/admin/divisions";
    case "create_event":
      return "/api/admin/events";
    case "create_organization":
      return "/api/admin/organizations";
    case "create_jeepney_stop":
      return "/api/admin/transit/stops";
  }
}

export async function publishEntityCreate(
  entityType: ProposalCreateType,
  patch: Record<string, unknown>,
): Promise<{ ok: boolean; error?: string; data?: unknown }> {
  const res = await fetch(adminCreatePath(entityType), {
    method: "POST",
    credentials: "same-origin",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(patch),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    return {
      ok: false,
      error: readApiError(data, res.status),
    };
  }
  const payload = data as Record<string, unknown>;
  const entity =
    payload.building ??
    payload.room ??
    payload.dorm ??
    payload.place ??
    payload.college ??
    payload.division ??
    payload.event ??
    payload.organization ??
    payload.stop;
  return { ok: true, data: entity ?? payload };
}

export async function submitCreateProposal(input: {
  entityType: ProposalCreateType;
  patch: Record<string, unknown>;
  submitterName?: string;
  submitterNote?: string;
  proposalId?: number | null;
}): Promise<{ ok: boolean; error?: string; proposal?: StoredProposalRef }> {
  return submitEntityProposal({
    entityType: input.entityType,
    entityId: 0,
    baseVersion: 0,
    patch: input.patch,
    submitterName: input.submitterName,
    submitterNote: input.submitterNote,
    proposalId: input.proposalId,
  });
}

export async function submitEntityProposal(input: {
  entityType: ProposalEntityType;
  entityId: number;
  baseVersion: number;
  patch: Record<string, unknown>;
  submitterName?: string;
  submitterNote?: string;
  proposalId?: number | null;
}): Promise<{ ok: boolean; error?: string; proposal?: StoredProposalRef }> {
  if (input.submitterName !== undefined) {
    const validation = validateSubmitterName(input.submitterName);
    if (!validation.ok) {
      return { ok: false, error: validation.error };
    }
  }
  if (input.submitterNote !== undefined) {
    const noteCheck = validateSubmitterNote(input.submitterNote);
    if (!noteCheck.ok) {
      return { ok: false, error: noteCheck.error };
    }
  }

  const proposalId =
    input.proposalId ??
    getStoredProposalForEntity(input.entityType, input.entityId)?.id ??
    null;

  const proposalToken =
    proposalId !== null ? getStoredProposalToken(proposalId) : undefined;

  const res = await fetch("/api/proposals", {
    method: "POST",
    credentials: "same-origin",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      ...input,
      proposalId,
      proposalToken,
      contributorId: ensureContributorId(),
      _hp: "",
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    return {
      ok: false,
      error: readApiError(data, res.status),
    };
  }
  const proposal = (
    data as {
      proposal?: StoredProposalRef & { status: string; withdrawToken?: string };
    }
  ).proposal;
  if (proposal) {
    const ref: StoredProposalRef = {
      id: proposal.id,
      entityType: input.entityType,
      entityId: input.entityId,
      status: proposal.status,
      ...(proposal.withdrawToken ? { token: proposal.withdrawToken } : {}),
    };
    rememberProposal(ref);
    return { ok: true, proposal: ref };
  }
  return { ok: true };
}

export async function withdrawEntityProposal(input: {
  proposalId: number;
}): Promise<{ ok: boolean; error?: string }> {
  const proposalToken = getStoredProposalToken(input.proposalId);
  const res = await fetch(`/api/proposals/${input.proposalId}/withdraw`, {
    method: "POST",
    credentials: "same-origin",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(proposalToken ? { proposalToken } : {}),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    return { ok: false, error: (data as { error?: string }).error };
  }
  removeStoredProposal(input.proposalId);
  return { ok: true };
}

export async function submitPinPositionProposal(input: {
  pinType: "building" | "dorm" | "event";
  entityId: number;
  baseVersion: number;
  lat: number;
  lon: number;
  entityLabel: string;
  submitterName?: string;
  proposalId?: number | null;
  eventLocations?: unknown[];
}): Promise<{ ok: boolean; error?: string; proposal?: StoredProposalRef }> {
  if (input.pinType === "event") {
    if (!input.eventLocations) {
      return { ok: false, error: "Event location data is missing." };
    }
    return submitEntityProposal({
      entityType: "event_locations",
      entityId: input.entityId,
      baseVersion: input.baseVersion,
      patch: { locations: input.eventLocations },
      submitterName: input.submitterName,
      proposalId: input.proposalId,
    });
  }

  return submitEntityProposal({
    entityType: input.pinType,
    entityId: input.entityId,
    baseVersion: input.baseVersion,
    patch: { lat: input.lat, lon: input.lon },
    submitterName: input.submitterName,
    proposalId: input.proposalId,
  });
}

export function resolveSubmitterName(input: {
  displayName?: string | null;
  username?: string | null;
  draftName?: string;
}) {
  return (
    input.displayName?.trim() ||
    input.username?.trim() ||
    input.draftName?.trim() ||
    ""
  );
}

function readApiError(data: unknown, status: number) {
  if (data && typeof data === "object" && "error" in data) {
    const message = (data as { error?: unknown }).error;
    if (typeof message === "string" && message.trim()) return message;
  }
  return `Request failed (${status}).`;
}
