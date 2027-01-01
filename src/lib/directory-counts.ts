import type { CampusBrowseTab } from "./browse-campus-shared";
import { isStudentOrganization } from "@constants/org-categories";
import {
  isFoodPlaceCategory,
  isLandmarkPlaceCategory,
} from "@constants/place-categories";

type Directories = {
  buildings: unknown[] | null;
  dorms: unknown[] | null;
  organizations: { category: string | null }[] | null;
  places: { category: string | null }[] | null;
};

/** How many entries each list holds, once its data is in. */
export function directoryCounts({
  buildings,
  dorms,
  organizations,
  places,
}: Directories): Partial<Record<CampusBrowseTab, number>> {
  const landmarks = places?.filter((p) => isLandmarkPlaceCategory(p.category));
  const food = places?.filter((p) => isFoodPlaceCategory(p.category));
  const orgs = organizations?.filter((o) => isStudentOrganization(o.category));
  return {
    buildings: buildings?.length,
    dorms: dorms?.length,
    landmarks: landmarks?.length,
    food: food?.length,
    services:
      places && landmarks && food
        ? places.length - landmarks.length - food.length
        : undefined,
    organizations: orgs?.length,
    offices:
      organizations && orgs ? organizations.length - orgs.length : undefined,
  };
}
