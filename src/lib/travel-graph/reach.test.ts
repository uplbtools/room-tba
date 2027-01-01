import { describe, expect, test } from "bun:test";
import { buildTravelGraph, dijkstra, edgeSeconds } from "./engine";
import { reachedPaths } from "./reach";

// A straight 300 m path: node 0, 1, 2, 3 each 100 m apart, heading east.
const graph = buildTravelGraph({
  meta: { coordScale: 1e6, nodeCount: 4, edgeCount: 3 },
  nodes: [0, 1, 2, 3].map((i) => [i, 14, 121 + i / 1000]),
  edges: [0, 1, 2].map((i) => [i, i + 1, 100, "footway", null, []]),
});
const edge = edgeSeconds(graph.edges[0]!, "walk")!;
const { seconds } = dijkstra(graph, 0, "walk");

describe("reachedPaths", () => {
  test("stops partway along a path when the time runs out", () => {
    const paths = reachedPaths(graph, seconds, edge * 1.5);
    expect(paths).toHaveLength(2);
    expect(paths[1]!.at(-1)![0]).toBeCloseTo(121.0015, 6);
  });

  test("a path reached from both ends is one whole piece", () => {
    const both = Float64Array.from([0, 0, 0, 0]);
    expect(reachedPaths(graph, both, edge * 0.6)).toHaveLength(3);
  });

  test("nothing is in reach of an unreachable start", () => {
    const none = new Float64Array(4).fill(Number.POSITIVE_INFINITY);
    expect(reachedPaths(graph, none, 900)).toEqual([]);
  });
});
