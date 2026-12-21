import type { APIRoute } from "astro";
import { json } from "@lib/api/json";
import {
  groupResponse,
  MINUTE,
  person,
  readBody,
  TOO_MANY_TRIES,
} from "@lib/api/planner-groups";
import { clientIp, rateLimitResponse } from "@lib/api/rate-limit";
import { sharedRateLimit } from "@lib/api/rate-limit-db";
import { groupName, positiveInt } from "@lib/planner/group-input";
import { createGroup } from "@lib/services/planner-group-service";

export const prerender = false;

// Start a friends group for a term. Returns its link code.
export const POST: APIRoute = ({ request }) =>
  groupResponse(async () => {
    const rate = await sharedRateLimit(
      `planner-group:create:${clientIp(request)}`,
      60,
      60 * MINUTE,
    );
    if (!rate.allowed) return rateLimitResponse(rate.resetAt, TOO_MANY_TRIES);
    const body = await readBody(request);
    const code = await createGroup({
      ...person(body),
      groupName: groupName(body.groupName),
      termId: positiveInt(body.termId),
    });
    return json({ code }, 201);
  });
