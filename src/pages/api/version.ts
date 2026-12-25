import type { APIRoute } from "astro";
import { json } from "@lib/api/json";
import { resolveServerBuildId } from "@lib/local/app-update";

export const prerender = false;

/** The deploy that answers this request. Installed apps compare it with their own bundle. */
export const GET: APIRoute = () => {
  const response = json({ id: resolveServerBuildId() });
  response.headers.set("Cache-Control", "no-store");
  return response;
};
