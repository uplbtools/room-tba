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
