import type { GroupRef } from "./group-view.js";

/** A request the API answers with 400 and this message. */
export class InputError extends Error {}

/** An unchecked request body. */
export type GroupBody = Partial<
  Record<
    | "action"
    | "token"
    | "name"
    | "groupName"
    | "termId"
    | "memberId"
    | "showClasses"
    | "refs",
    unknown
  >
>;

export const isGroupCode = (value: unknown): value is string =>
  typeof value === "string" && /^[a-z0-9_-]{12}$/.test(value);

function text(value: unknown, max: number, missing: string): string {
  const trimmed = typeof value === "string" ? value.trim() : "";
  if (!trimmed) throw new InputError(missing);
  if (trimmed.length > max) {
    throw new InputError(`Keep it to ${max} characters`);
  }
  return trimmed;
}

export const personName = (value: unknown) =>
  text(value, 30, "Enter your name");
export const groupName = (value: unknown) => text(value, 40, "Name the group");

export function memberToken(value: unknown): string {
  if (typeof value !== "string" || value.length < 20 || value.length > 64) {
    throw new InputError("Invalid token");
  }
  return value;
}

export function positiveInt(value: unknown): number {
  if (!Number.isInteger(value) || (value as number) < 1) {
    throw new InputError("Invalid id");
  }
  return value as number;
}

const REF_LENGTHS = [16, 16, 12];

export function groupRefs(value: unknown): GroupRef[] {
  const ok =
    Array.isArray(value) &&
    value.length <= 60 &&
    value.every(
      (ref) =>
        Array.isArray(ref) &&
        ref.length === 3 &&
        ref.every(
          (part, i) =>
            typeof part === "string" && part.length <= (REF_LENGTHS[i] ?? 0),
        ),
    );
  if (!ok) throw new InputError("Invalid classes");
  return value as GroupRef[];
}
