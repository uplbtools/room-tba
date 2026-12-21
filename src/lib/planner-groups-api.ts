import type { GroupRef, GroupView } from "@lib/planner/group-view";

export class GroupRequestError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

async function request<T>(path: string, body?: object): Promise<T> {
  const response = await fetch(`/api/planner-groups${path}`, {
    signal: AbortSignal.timeout(30_000),
    ...(body && {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  });
  const data = await response.json();
  if (!response.ok) throw new GroupRequestError(response.status, data.error);
  return data;
}

export type GroupPerson = {
  token: string;
  name: string;
  showClasses: boolean;
  refs: GroupRef[];
};

export const fetchGroup = (code: string) => request<GroupView>(`/${code}`);

export const fetchGroupVersion = async (code: string) =>
  (await request<{ version: string }>(`/${code}?version=1`)).version;

export const createGroup = (
  body: GroupPerson & { groupName: string; termId: number },
) => request<{ code: string }>("", body);

type GroupActions = {
  join: [GroupPerson, unknown];
  publish: [{ token: string; refs: GroupRef[] }, unknown];
  update: [{ token: string; showClasses: boolean }, unknown];
  me: [{ token: string }, { memberId: number; isOwner: boolean }];
  leave: [{ token: string }, unknown];
  remove: [{ token: string; memberId: number }, unknown];
  rename: [{ token: string; name: string }, unknown];
  reset: [{ token: string }, { code: string }];
};

export const groupAction = <A extends keyof GroupActions>(
  action: A,
  code: string,
  body: GroupActions[A][0],
) => request<GroupActions[A][1]>(`/${code}`, { action, ...body });
