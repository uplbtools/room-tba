import {
  groupRefs,
  type GroupBody,
  InputError,
  memberToken,
  personName,
} from "@lib/planner/group-input";
import { GroupError } from "@lib/services/planner-group-service";
import { errorResponse } from "./json";

export const MINUTE = 60_000;
export const TOO_MANY_TRIES =
  "Too many tries. Wait a few minutes and try again.";

/** The caller's name, plan and what friends see, for creating or joining. */
export const person = (body: GroupBody) => ({
  token: memberToken(body.token),
  name: personName(body.name),
  showClasses: body.showClasses === true,
  refs: groupRefs(body.refs),
});

export async function readBody(request: Request): Promise<GroupBody> {
  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== "object") throw new InputError("Invalid JSON");
  return body as GroupBody;
}

/** Runs a group request and turns its known errors into JSON responses. */
export async function groupResponse(
  work: () => Promise<Response>,
): Promise<Response> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof InputError) return errorResponse(error.message, 400);
    if (error instanceof GroupError) {
      return errorResponse(error.message, error.status);
    }
    console.error("Friends schedule request failed:", error);
    return errorResponse("Something went wrong. Try again.", 500);
  }
}
