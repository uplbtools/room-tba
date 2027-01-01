import type { LabelRect } from "./map-label-declutter";

export type GroupablePin = {
  rect: LabelRect;
  /** Lower leads its group. 0 (the chosen place) always stands alone. */
  priority: number;
  /** Green dorms and maroon class buildings stay apart a little longer. */
  tone: string;
};

/** Nearer than a pin and its ring, two of the same kind touch. */
const SAME_TONE_PX = 28;
/** Most of a pin: the one behind is hard to read or tap. */
const OTHER_TONE_PX = 20;

const middle = (rect: LabelRect) => ({
  x: (rect.left + rect.right) / 2,
  y: (rect.top + rect.bottom) / 2,
});

/**
 * Pins standing on each other become one pin with a count: its index, then
 * the indexes of the ones it speaks for. Each pin joins the nearest leader
 * only, so a dense map never chains into one giant group.
 */
export function groupPins(
  pins: readonly GroupablePin[],
): Map<number, number[]> {
  const order = pins
    .map((pin, index) => ({ pin, index, at: middle(pin.rect) }))
    .filter(({ pin }) => pin.priority > 0)
    .sort((a, b) => a.pin.priority - b.pin.priority || a.index - b.index);
  const leaders: typeof order = [];
  const groups = new Map<number, number[]>();
  for (const entry of order) {
    const [nearest] = leaders
      .map((leader) => ({
        leader,
        apart: Math.hypot(leader.at.x - entry.at.x, leader.at.y - entry.at.y),
      }))
      .filter(
        ({ leader, apart }) =>
          apart <
          (leader.pin.tone === entry.pin.tone ? SAME_TONE_PX : OTHER_TONE_PX),
      )
      .sort((a, b) => a.apart - b.apart);
    if (!nearest) {
      leaders.push(entry);
      continue;
    }
    const members = groups.get(nearest.leader.index);
    if (members) members.push(entry.index);
    else groups.set(nearest.leader.index, [entry.index]);
  }
  return groups;
}

/** Closer in than this, the map has nothing new to show. */
const CLOSEST_ZOOM = 19;
/** Far enough apart to tap each one. */
const APART_PX = 44;

/**
 * The zoom that pulls a group apart, or null when its places share a spot
 * (offices in one building) and only a list can tell them apart.
 */
export function zoomToSplit(
  points: readonly { x: number; y: number }[],
  zoom: number,
): number | null {
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  const spread = Math.hypot(
    Math.max(...xs) - Math.min(...xs),
    Math.max(...ys) - Math.min(...ys),
  );
  if (spread < 1) return null;
  const wanted = Math.max(zoom + 1, zoom + Math.log2(APART_PX / spread));
  return wanted <= CLOSEST_ZOOM ? wanted : null;
}
