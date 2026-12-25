import type { APIRoute } from "astro";
import { errorResponse, json } from "@lib/api/json";
import {
  groupResponse,
  MINUTE,
  person,
  readBody,
  TOO_MANY_TRIES,
} from "@lib/api/planner-groups";
import {
  checkRateLimit,
  clientIp,
  rateLimitResponse,
} from "@lib/api/rate-limit";
import { sharedRateLimit } from "@lib/api/rate-limit-db";
import {
  type GroupBody,
  groupName,
  groupRefs,
  InputError,
  isGroupCode,
  memberToken,
  positiveInt,
} from "@lib/planner/group-input";
import * as groups from "@lib/services/planner-group-service";

export const prerender = false;

const notFound = () => errorResponse("Group not found.", 404);

// What the link shows, or with ?version=1 only the stamp a poll compares.
export const GET: APIRoute = ({ params, request, url }) =>
  groupResponse(async () => {
    const rate = checkRateLimit(
      `read:planner-group:${clientIp(request)}`,
      300,
      MINUTE,
    );
    if (!rate.allowed) return rateLimitResponse(rate.resetAt, TOO_MANY_TRIES);
    const { code } = params;
    if (!isGroupCode(code)) return notFound();
    return json(
      url.searchParams.has("version")
        ? { version: await groups.groupVersion(code) }
        : await groups.readGroup(code),
    );
  });

/** [requests, window], counted per member except for joining. */
const LIMITS: Record<string, [number, number]> = {
  join: [200, 10 * MINUTE],
  publish: [60, 10 * MINUTE],
  update: [60, 10 * MINUTE],
  reset: [10, 60 * MINUTE],
};

const ACTIONS: Record<
  string,
  (code: string, token: string, body: GroupBody) => Promise<unknown>
> = {
  join: (code, _token, body) => groups.joinGroup(code, person(body)),
  publish: (code, token, body) =>
    groups.publishRefs(code, token, groupRefs(body.refs)),
  update: (code, token, body) =>
    groups.updateMember(code, token, {
      showClasses: body.showClasses === true,
    }),
  me: groups.whoAmI,
  leave: groups.leaveGroup,
  remove: (code, token, body) =>
    groups.removeMember(code, token, positiveInt(body.memberId)),
  rename: (code, token, body) =>
    groups.renameGroup(code, token, groupName(body.name)),
  reset: async (code, token) => ({ code: await groups.resetLink(code, token) }),
};

// Member actions: { action, token, ... }. The token proves who is asking.
export const POST: APIRoute = ({ params, request }) =>
  groupResponse(async () => {
    const { code } = params;
    if (!isGroupCode(code)) return notFound();
    const body = await readBody(request);
    const action = String(body.action);
    const run = Object.hasOwn(ACTIONS, action) ? ACTIONS[action] : undefined;
    if (!run) throw new InputError("Unknown action");
    const token = memberToken(body.token);
    const limit = LIMITS[action];
    if (limit) {
      const who = action === "join" ? clientIp(request) : token.slice(0, 16);
      const rate = await sharedRateLimit(
        `planner-group:${action}:${who}`,
        ...limit,
      );
      if (!rate.allowed) return rateLimitResponse(rate.resetAt, TOO_MANY_TRIES);
    }
    return json((await run(code, token, body)) ?? { ok: true });
  });
