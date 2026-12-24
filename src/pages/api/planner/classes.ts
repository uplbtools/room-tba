import type { APIRoute } from "astro";
import { getAllClasses } from "@lib/services/map-data-service";

export const prerender = false;

/** Full class list for a term; the randomized planner scheduler needs every section. */
export const GET = (async ({ url }) => {
  const raw = url.searchParams.get("term_id");
  const termId = raw !== null && raw !== "" ? Number(raw) : NaN;
  if (!Number.isInteger(termId)) {
    return new Response(JSON.stringify({ error: "term_id is required" }), {
      status: 400,
      headers: { "content-type": "application/json" },
    });
  }
  const rows = await getAllClasses(termId);
  return new Response(JSON.stringify({ rows }), {
    headers: { "content-type": "application/json" },
  });
}) satisfies APIRoute;
