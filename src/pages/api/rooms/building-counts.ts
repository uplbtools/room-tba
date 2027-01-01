import type { APIRoute } from "astro";
import { cachedJson, json } from "@lib/api/json";
import { getBuildingRoomCounts } from "@lib/services/map-data-service";

export const prerender = false;

export const GET = (async () => {
  try {
    const data = await getBuildingRoomCounts();
    return cachedJson({ data, success: true }, 200, {
      "Access-Control-Allow-Origin": "*",
    });
  } catch {
    return json({ error: "Couldn't fetch room counts", success: false }, 500);
  }
}) satisfies APIRoute;
