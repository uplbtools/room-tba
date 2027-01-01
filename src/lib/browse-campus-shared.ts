export type CampusBrowseTab =
  | "explore"
  | "buildings"
  | "dorms"
  | "colleges"
  | "divisions"
  | "organizations"
  | "offices"
  | "landmarks"
  | "food"
  | "services"
  | "jeepney";

export function campusBrowseQuery(tab: CampusBrowseTab) {
  return {
    category: "browse" as const,
    type: "result" as const,
    value: tab,
  };
}

/**
 * What the search bar reads while a browse list is open. Typing there
 * searches the whole campus, so the list has no filter box of its own.
 */
export const CAMPUS_BROWSE_LABELS: Record<CampusBrowseTab, string> = {
  explore: "Explore campus",
  buildings: "Class buildings",
  dorms: "Dorms",
  colleges: "Colleges",
  divisions: "Divisions",
  organizations: "Student orgs",
  offices: "Offices",
  landmarks: "Landmarks",
  food: "Food & stores",
  services: "Services",
  jeepney: "Jeep & bus routes",
};
