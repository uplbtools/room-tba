import { edgeCoordinates, edgeSeconds, type TravelGraph } from "./engine";

type Line = [number, number][];

/** The part of a line between two fractions of its length. */
function slice(line: Line, from: number, to: number): Line {
  const lengths = line.slice(1).map(([lng, lat], i) => {
    const [prevLng, prevLat] = line[i] as [number, number];
    return Math.hypot(lng - prevLng, lat - prevLat);
  });
  const total = lengths.reduce((sum, length) => sum + length, 0);
  if (total === 0) return line;
  const at = (distance: number): [number, number] => {
    let left = distance;
    for (const [i, length] of lengths.entries()) {
      if (left <= length || i === lengths.length - 1) {
        const [aLng, aLat] = line[i] as [number, number];
        const [bLng, bLat] = line[i + 1] as [number, number];
        const t = length === 0 ? 0 : Math.min(1, left / length);
        return [aLng + (bLng - aLng) * t, aLat + (bLat - aLat) * t];
      }
      left -= length;
    }
    return line.at(-1) as [number, number];
  };
  let walked = 0;
  const inside: Line = [];
  for (const [i, length] of lengths.entries()) {
    walked += length;
    if (walked > from * total && walked < to * total) {
      inside.push(line[i + 1] as [number, number]);
    }
  }
  return [at(from * total), ...inside, at(to * total)];
}

/**
 * Every stretch of path a walker gets to within `limit` seconds, cut off where
 * the time runs out. `seconds` is a full Dijkstra run from where they start.
 */
export function reachedPaths(
  graph: TravelGraph,
  seconds: Float64Array,
  limit: number,
): Line[] {
  return graph.edges.flatMap((edge, i): Line[] => {
    const cost = edgeSeconds(edge, "walk");
    if (!cost) return [];
    const reach = (node: number) =>
      Math.min(1, Math.max(0, (limit - (seconds[node] ?? Infinity)) / cost));
    const fromStart = reach(edge[0]);
    const fromEnd = reach(edge[1]);
    if (fromStart === 0 && fromEnd === 0) return [];
    const line = edgeCoordinates(graph, i);
    if (fromStart + fromEnd >= 1) return [line];
    return [
      ...(fromStart > 0 ? [slice(line, 0, fromStart)] : []),
      ...(fromEnd > 0 ? [slice(line, 1 - fromEnd, 1)] : []),
    ];
  });
}
