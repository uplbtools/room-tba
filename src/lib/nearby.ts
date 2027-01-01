import { distanceMeters } from "./campus-route";
import { isLandmarkPlaceCategory } from "@constants/place-categories";
import type { AppContextData } from "./context";
import { freePhoto } from "./landmark-images";

/** A building, dorm or place in the shape the Explore cards show. */
export type Spot = {
  category: "building" | "dorm" | "place";
  name: string;
  kind: string;
  icon: string;
  image: string | null;
  lat: number;
  lon: number;
};

/** Everything a student might walk to, except food and other services. */
export function campusSpots(data: AppContextData): Spot[] {
  if (!data.loaded) return [];
  const spot = (
    category: Spot["category"],
    name: string,
    kind: string,
    icon: string,
    row: { lat: number | null; lon: number | null; imageUrl?: string | null },
  ): Spot[] =>
    row.lat == null || row.lon == null
      ? []
      : [
          {
            category,
            name,
            kind,
            icon,
            image: freePhoto(category, name, row.imageUrl),
            lat: row.lat,
            lon: row.lon,
          },
        ];
  return [
    ...data.buildings.flatMap((b) =>
      spot(
        "building",
        b.buildingName,
        b.buildingType === "admin" ? "Administrative" : "Class building",
        "building",
        b,
      ),
    ),
    ...data.dorms.flatMap((d) => spot("dorm", d.dormName, "Dorm", "dorm", d)),
    ...data.places
      .filter((p) => isLandmarkPlaceCategory(p.category))
      .flatMap((p) => spot("place", p.name, "Landmark", "landmark", p)),
  ];
}

/** The closest spots first, each with its straight-line distance. */
export function nearestSpots(
  spots: readonly Spot[],
  from: { lat: number; lon: number },
  limit: number,
): (Spot & { meters: number })[] {
  return spots
    .map((spot) => ({ ...spot, meters: distanceMeters(from, spot) }))
    .sort((a, b) => a.meters - b.meters)
    .slice(0, limit);
}

/** The closest known place within `meters`, to say where a spot is. */
export function nameOfSpot(
  data: AppContextData,
  at: { lat: number; lng: number },
  meters: number,
): string | undefined {
  const spot = nearestSpots(
    campusSpots(data),
    { lat: at.lat, lon: at.lng },
    1,
  )[0];
  return spot && spot.meters < meters ? spot.name : undefined;
}
