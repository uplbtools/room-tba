import { freePhoto } from "@lib/landmark-images";
import type { AppContextData } from "@lib/types";

/** The small, one-question suggestions, each about one thing on the map. */
export type SuggestTarget = {
  kind: "hours" | "photo" | "directions" | "comfort" | "class-room";
  entityType: "building" | "dorm" | "place" | "room" | "class";
  id: number;
  version: number;
  name: string;
  /** Said under the title; the name when left out. */
  detail?: string;
  imageUrl?: string | null;
  crFacilities?: readonly string[];
  /** Shown as an example only, so people type the room they know. */
  guess?: string | null;
  at?: { lat: number; lng: number };
};

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function daysLabel(open: readonly boolean[]): string {
  const on = DAYS.filter((_, index) => open[index]);
  if (on.length === DAYS.length) return "Every day";
  const first = open.indexOf(true);
  const last = open.lastIndexOf(true);
  return on.length > 2 && last - first + 1 === on.length
    ? `${DAYS[first]} to ${DAYS[last]}`
    : on.join(", ");
}

/** "07:30" to "7:30 AM", "18:00" to "6 PM". */
function clock(time: string): string {
  const [hour = 0, minute = 0] = time.split(":").map(Number);
  const twelve = hour % 12 || 12;
  const minutes = minute ? `:${String(minute).padStart(2, "0")}` : "";
  return `${twelve}${minutes} ${hour < 12 ? "AM" : "PM"}`;
}

/** One line the way places already write it: "Mon to Fri, 7 AM to 6 PM". */
export function hoursLine(
  open: readonly boolean[],
  from: string,
  to: string,
): string | null {
  if (!open.some(Boolean) || !from || !to) return null;
  return `${daysLabel(open)}, ${clock(from)} to ${clock(to)}`;
}

/** When something was sent, said the way a person would. */
export function sentWhen(sent: string | number | Date, now: Date): string {
  const day = (date: Date) =>
    new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" }).format(date);
  const date = new Date(sent);
  const ago = (Date.parse(day(now)) - Date.parse(day(date))) / 86_400_000;
  if (ago <= 0) return "today";
  if (ago === 1) return "yesterday";
  return new Intl.DateTimeFormat("en-PH", {
    timeZone: "Asia/Manila",
    ...(ago < 7 ? { weekday: "long" } : { month: "short", day: "numeric" }),
  }).format(date);
}

/** What the map still lacks: one place for each kind of gap. */
export function helpWanted(
  data: AppContextData,
): { missing: string; icon: string; target: SuggestTarget }[] {
  if (!data.loaded) return [];
  const place = data.places.find(
    (row) => !row.hours && ["food", "service"].includes(row.category),
  );
  const noPhoto = data.buildings.find(
    (row) => !freePhoto("building", row.buildingName, row.imageUrl),
  );
  const noComfort = data.buildings.find(
    (row) =>
      row !== noPhoto &&
      row.buildingType !== "admin" &&
      !row.crFacilities?.length,
  );
  const building = (
    row: (typeof data.buildings)[number],
    kind: SuggestTarget["kind"],
  ): SuggestTarget => ({
    kind,
    entityType: "building",
    id: row.id,
    version: row.version,
    name: row.buildingName,
    imageUrl: row.imageUrl,
    crFacilities: [],
    at: { lat: row.lat, lng: row.lon },
  });
  return [
    ...(place
      ? [
          {
            missing: "No opening hours yet",
            icon: "store",
            target: {
              kind: "hours" as const,
              entityType: "place" as const,
              id: place.id,
              version: place.version,
              name: place.name,
              ...(place.lat !== null && place.lon !== null
                ? { at: { lat: place.lat, lng: place.lon } }
                : {}),
            },
          },
        ]
      : []),
    ...(noPhoto
      ? [
          {
            missing: "No photo yet",
            icon: "building",
            target: building(noPhoto, "photo"),
          },
        ]
      : []),
    ...(noComfort
      ? [
          {
            missing: "Nothing about its comfort rooms yet",
            icon: "building",
            target: building(noComfort, "comfort"),
          },
        ]
      : []),
  ];
}
