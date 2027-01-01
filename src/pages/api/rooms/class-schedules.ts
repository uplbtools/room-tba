import type { APIRoute } from "astro";
import { cachedJson, json } from "@lib/api/json";
import { getBuildingClasses } from "@lib/services/map-data-service";

export const prerender = false;

/** Every class in one building: "classes now" and what is on in each room. */
export const GET = (async ({ url }) => {
  const buildingId = Number(url.searchParams.get("building_id"));
  const termIdRaw = url.searchParams.get("term_id");
  const termId =
    termIdRaw !== null && termIdRaw !== "" ? Number(termIdRaw) : undefined;

  if (!Number.isInteger(buildingId) || buildingId < 1) {
    return json({ error: "Invalid building_id", success: false }, 400);
  }
  if (termId !== undefined && !Number.isFinite(termId)) {
    return json({ error: "Invalid term_id", success: false }, 400);
  }

  try {
    const classes = await getBuildingClasses(buildingId, termId);
    // `data` is for app copies still cached on phones from before `classes`.
    const data = classes.map((row) => row.schedule);
    return cachedJson({ data, classes, success: true }, 200, {
      "Access-Control-Allow-Origin": "*",
    });
  } catch {
    return json(
      { error: "Couldn't fetch class schedules", success: false },
      500,
    );
  }
}) satisfies APIRoute;
