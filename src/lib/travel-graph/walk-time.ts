/**
 * Walking seconds between two [lng, lat] points on the campus path network, or
 * null when either one is off it. Same graph as Directions, so the two agree.
 */
export async function walkSeconds(
  from: [number, number],
  to: [number, number],
): Promise<number | null> {
  const [{ loadTravelGraph }, { planJourneys }] = await Promise.all([
    import("./load"),
    import("./journey"),
  ]);
  const { journeys } = planJourneys({
    graph: await loadTravelGraph(),
    origin: { lat: from[1], lng: from[0] },
    destination: { lat: to[1], lng: to[0] },
    routes: [],
  });
  return journeys[0]?.seconds ?? null;
}

/**
 * Walking seconds from one point to many, in one pass over the path network.
 * Null for a point the network does not reach.
 */
export async function walkSecondsToEach(
  from: [number, number],
  targets: readonly [number, number][],
): Promise<(number | null)[]> {
  const [{ loadTravelGraph }, { dijkstra, nearestNodeIndex }] =
    await Promise.all([import("./load"), import("./engine")]);
  const graph = await loadTravelGraph();
  const { seconds } = dijkstra(
    graph,
    nearestNodeIndex(graph, from[1], from[0]),
    "walk",
  );
  return targets.map(([lng, lat]) => {
    const value = seconds[nearestNodeIndex(graph, lat, lng)];
    return Number.isFinite(value) ? value : null;
  });
}
