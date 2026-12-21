import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { and, count, eq, inArray, lt, max, sql } from "drizzle-orm";
import {
  classesTable,
  plannerGroupMembersTable as members,
  plannerGroupsTable as groups,
  roomsTable,
  termsTable,
} from "@drizzle/schema";
import { db } from "@lib/db";
import {
  changedCourses,
  MAX_GROUP_MEMBERS,
  memberView,
  type ClassRow,
  type GroupMemberRow,
  type GroupRef,
  type GroupView,
} from "@lib/planner/group-view";
import { sectionNaturalKey } from "@lib/planner/types";

const CODE_ALPHABET = "abcdefghjkmnpqrstvwxyz23456789_-";
const DAY_MS = 24 * 60 * 60 * 1000;
const KEEP_AFTER_TERM_MS = 30 * DAY_MS;
const FALLBACK_TERM_MS = 150 * DAY_MS;

export class GroupError extends Error {
  constructor(
    readonly status: 400 | 401 | 403 | 404 | 409,
    message: string,
  ) {
    super(message);
  }
}

export const hashToken = (token: string) =>
  createHash("sha256").update(token).digest("hex");

const sameHash = (a: string, b: string) =>
  a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/** 12 random characters from a 32 letter alphabet, 60 bits. */
function newCode(): string {
  return Array.from(randomBytes(12), (byte) => CODE_ALPHABET[byte % 32]).join(
    "",
  );
}

const iso = (stamp: string | null) =>
  stamp ? new Date(`${stamp.replace(" ", "T")}Z`).toISOString() : null;

async function findGroup(code: string) {
  const [row] = await db
    .select({
      id: groups.id,
      code: groups.code,
      name: groups.name,
      termId: groups.termId,
      expiresAt: groups.expiresAt,
      endsOn: termsTable.endsOn,
    })
    .from(groups)
    .innerJoin(termsTable, eq(termsTable.id, groups.termId))
    .where(eq(groups.code, code));
  if (!row)
    throw new GroupError(
      404,
      "That link doesn't work. It may have been reset.",
    );
  return row;
}

const isReadOnly = (endsOn: string | null) =>
  endsOn !== null && new Date(`${endsOn}Z`).getTime() < Date.now();

function assertWritable(group: { endsOn: string | null }) {
  if (isReadOnly(group.endsOn))
    throw new GroupError(403, "This term is over, so the group is read-only.");
}

/** The group and the caller's own member row. The token proves the row is theirs. */
async function authorize(code: string, token: string) {
  const group = await findGroup(code);
  const rows = await db
    .select()
    .from(members)
    .where(eq(members.groupId, group.id));
  const hash = hashToken(token);
  const me = rows.find((row) => sameHash(row.secretHash, hash));
  if (!me) throw new GroupError(401, "You're not in this group.");
  return { group, me, memberCount: rows.length };
}

async function assertOwner(code: string, token: string) {
  const found = await authorize(code, token);
  if (!found.me.isOwner)
    throw new GroupError(
      403,
      "Only the person who started the group can do that.",
    );
  return found;
}

type Person = {
  token: string;
  name: string;
  showClasses: boolean;
  refs: GroupRef[];
};

/** Starts a group for a term with the caller as its owner. Returns the link code. */
export async function createGroup(
  input: Person & { termId: number; groupName: string },
): Promise<string> {
  const [term] = await db
    .select()
    .from(termsTable)
    .where(eq(termsTable.id, input.termId));
  if (!term) throw new GroupError(404, "That term was not found.");
  const ends = term.endsOn
    ? new Date(`${term.endsOn}Z`).getTime()
    : Date.now() + FALLBACK_TERM_MS;
  if (ends < Date.now()) throw new GroupError(403, "That term is over.");
  await db.delete(groups).where(lt(groups.expiresAt, sql`now()`));
  const code = newCode();
  await db.transaction(async (tx) => {
    const [group] = await tx
      .insert(groups)
      .values({
        code,
        termId: input.termId,
        name: input.groupName,
        expiresAt: new Date(ends + KEEP_AFTER_TERM_MS).toISOString(),
      })
      .returning({ id: groups.id });
    if (!group) throw new Error("Group insert returned no row");
    await tx.insert(members).values({
      groupId: group.id,
      secretHash: hashToken(input.token),
      name: input.name,
      isOwner: true,
      showClasses: input.showClasses,
      refs: input.refs,
    });
  });
  return code;
}

/** Adds the caller to a group. Joining again with the same token updates their row. */
export async function joinGroup(code: string, input: Person): Promise<void> {
  const group = await findGroup(code);
  assertWritable(group);
  const rows = await db
    .select()
    .from(members)
    .where(eq(members.groupId, group.id));
  const hash = hashToken(input.token);
  const again = rows.find((row) => sameHash(row.secretHash, hash));
  const values = {
    name: input.name,
    showClasses: input.showClasses,
    refs: input.refs,
    updatedAt: sql`now()`,
  };
  if (again) {
    await db.update(members).set(values).where(eq(members.id, again.id));
    return;
  }
  if (rows.length >= MAX_GROUP_MEMBERS)
    throw new GroupError(
      409,
      `This group is full (${MAX_GROUP_MEMBERS} people).`,
    );
  await db
    .insert(members)
    .values({ ...values, groupId: group.id, secretHash: hash });
}

/** Replaces the caller's sections and notes what changed. */
export async function publishRefs(
  code: string,
  token: string,
  refs: GroupRef[],
): Promise<void> {
  const { group, me } = await authorize(code, token);
  assertWritable(group);
  const changed = changedCourses(me.refs, refs);
  if (!changed) return;
  await db
    .update(members)
    .set({ refs, changed, changedAt: sql`now()`, updatedAt: sql`now()` })
    .where(eq(members.id, me.id));
}

/** Changes the caller's display name or what friends see. */
export async function updateMember(
  code: string,
  token: string,
  patch: { name?: string; showClasses?: boolean },
): Promise<void> {
  const { group, me } = await authorize(code, token);
  assertWritable(group);
  await db
    .update(members)
    .set({ ...patch, updatedAt: sql`now()` })
    .where(eq(members.id, me.id));
}

/** The caller's member id and whether they own the group. */
export async function whoAmI(code: string, token: string) {
  const { me } = await authorize(code, token);
  return { memberId: me.id, isOwner: me.isOwner };
}

/** Deletes the caller's row right away. The last person out deletes the group. */
export async function leaveGroup(code: string, token: string): Promise<void> {
  const { group, me, memberCount } = await authorize(code, token);
  if (memberCount === 1) await db.delete(groups).where(eq(groups.id, group.id));
  else {
    await db.delete(members).where(eq(members.id, me.id));
    if (me.isOwner) {
      const [next] = await db
        .select({ id: members.id })
        .from(members)
        .where(eq(members.groupId, group.id))
        .orderBy(members.id)
        .limit(1);
      if (next)
        await db
          .update(members)
          .set({ isOwner: true })
          .where(eq(members.id, next.id));
    }
  }
}

/** The owner removes someone, for a lost phone or a name that shouldn't be there. */
export async function removeMember(
  code: string,
  token: string,
  memberId: number,
): Promise<void> {
  const { group, me } = await assertOwner(code, token);
  if (memberId === me.id)
    throw new GroupError(400, "Use Leave group to remove yourself.");
  await db
    .delete(members)
    .where(and(eq(members.id, memberId), eq(members.groupId, group.id)));
}

/** The owner renames the group. */
export async function renameGroup(
  code: string,
  token: string,
  name: string,
): Promise<void> {
  const { group } = await assertOwner(code, token);
  await db.update(groups).set({ name }).where(eq(groups.id, group.id));
}

/** The owner gets a new code. The old link stops working. */
export async function resetLink(code: string, token: string): Promise<string> {
  const { group } = await assertOwner(code, token);
  const next = newCode();
  await db.update(groups).set({ code: next }).where(eq(groups.id, group.id));
  return next;
}

/** One stamp that changes when anyone joins, leaves or publishes, or the term's classes are re-imported. */
export async function groupVersion(code: string): Promise<string> {
  const group = await findGroup(code);
  const [row] = await db
    .select({
      people: count(),
      latest: max(members.updatedAt),
      imported: termsTable.classesImportedAt,
    })
    .from(members)
    .innerJoin(groups, eq(groups.id, members.groupId))
    .innerJoin(termsTable, eq(termsTable.id, groups.termId))
    .where(eq(members.groupId, group.id))
    .groupBy(termsTable.classesImportedAt);
  return `${row?.people ?? 0}:${row?.latest ?? ""}:${row?.imported ?? ""}:${group.name}`;
}

/** What anyone with the link may see. Each member's classes are joined to the live class list here. */
export async function readGroup(code: string): Promise<GroupView> {
  const group = await findGroup(code);
  const rows = await db
    .select()
    .from(members)
    .where(eq(members.groupId, group.id))
    .orderBy(members.id);
  const codes = [
    ...new Set(rows.flatMap((row) => row.refs.map((ref) => ref[0]))),
  ];
  const classes = new Map<string, ClassRow>();
  if (codes.length > 0) {
    const found = await db
      .select({
        courseCode: classesTable.courseCode,
        section: classesTable.section,
        type: classesTable.type,
        schedule: classesTable.schedule,
        roomCode: roomsTable.roomCode,
      })
      .from(classesTable)
      .leftJoin(roomsTable, eq(roomsTable.id, classesTable.roomId))
      .where(
        and(
          eq(classesTable.termId, group.termId),
          inArray(classesTable.courseCode, codes),
        ),
      );
    for (const row of found) {
      if (row.courseCode && row.section && row.type)
        classes.set(
          sectionNaturalKey({
            courseCode: row.courseCode,
            section: row.section,
            type: row.type,
          }),
          row,
        );
    }
  }
  return {
    code: group.code,
    name: group.name,
    termId: group.termId,
    readOnly: isReadOnly(group.endsOn),
    members: rows.map((row) =>
      memberView(
        {
          id: row.id,
          name: row.name,
          isOwner: row.isOwner,
          showClasses: row.showClasses,
          refs: row.refs,
          changedAt: iso(row.changedAt),
          changed: row.changed,
          updatedAt: iso(row.updatedAt),
        } satisfies GroupMemberRow,
        classes,
      ),
    ),
  };
}
