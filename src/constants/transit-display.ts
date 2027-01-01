/**
 * How routes look and read in the jeepney screens. Kept in code because the
 * database rows carry no short name, line style or place for a warning.
 */

/** Color and dash both say which route it is, so neither works alone. */
export type RouteLine = "solid" | "dashed" | "dotted" | "dash-dot";

type CampusRoute = {
  title: string;
  color: string;
  line: RouteLine;
  /** Where it goes, in a few words. */
  goes: string;
  notice?: { title?: string; detail: string };
  /** Jeeps fill up where they start, so board there: each way has its own. */
  terminals?: { forward: string; reverse: string };
};

export const CAMPUS_ROUTE_DISPLAY: Readonly<Record<string, CampusRoute>> = {
  "kaliwa-kanan": {
    title: "Kaliwa / Kanan",
    color: "#c10007",
    line: "solid",
    goes: "Olivarez, Main Library, dorms",
  },
  forestry: {
    title: "Forestry",
    color: "#bb4d00",
    line: "dashed",
    goes: "Up to the Forestry campus",
    notice: {
      title: "Board at the terminal",
      detail: "Jeeps fill up there and rarely have room later.",
    },
    terminals: {
      forward: "Forestry Jeep Terminal",
      reverse: "Upper Forestry Jeep Terminal",
    },
  },
  snodlob: {
    title: "UPLB Loop",
    color: "#008236",
    line: "dotted",
    goes: "Copeland, dorms, Vet Med",
    notice: {
      title: "Look for the UPLB LOOP sign",
      detail:
        "Drivers may take another way or skip Copeland. Check before you get on.",
    },
  },
  "up-rural": {
    title: "UP Rural",
    color: "#342c98",
    line: "dash-dot",
    goes: "Pili Drive, IPB, Jubileeville",
  },
};

/** Shown above the stop list, where it decides which jeep to take. */
export const ROUTE_STOP_NOTES: Readonly<Record<string, string>> = {
  "kaliwa-kanan":
    "At Freedom Park, ask if it passes the Student Union or the dorms.",
};

/** One row per place out of town; its way back sits on the same page. */
export const OUT_OF_TOWN_ROUTES: readonly {
  id: string;
  title: string;
  detail: string;
  backId?: string;
}[] = [
  {
    id: "uplb-to-upd",
    title: "UP Diliman",
    detail: "DLTB bus from campus, book first",
    backId: "upd-to-uplb",
  },
  {
    id: "uplb-to-buendia",
    title: "Buendia, Manila",
    detail: "DLTB bus from campus, book first",
    backId: "buendia-to-uplb",
  },
  {
    id: "lb-to-buendia",
    title: "Buendia, Manila",
    detail: "Bus from Olivarez Plaza Mall",
    backId: "buendia-to-lb",
  },
  {
    id: "lb-to-calamba",
    title: "Calamba",
    detail: "Jeep from Olivarez Plaza Mall",
  },
  {
    id: "lb-to-san-pablo",
    title: "San Pablo",
    detail: "Jeep from the Junction",
  },
  {
    id: "lb-to-sta-cruz",
    title: "Sta. Cruz",
    detail: "Jeep from the Junction",
  },
];
