// The road a rider will take, for the blue line on the delivery map. Asked from OpenStreetMap's free OSRM routing service;
// when it cannot be reached the map keeps its plain dotted line, so tracking never depends on it.
export type Point = { lat: number; lng: number };

const SERVICE = "https://router.project-osrm.org/route/v1/driving";

/** The road from one place to another as points to draw, with its length in metres and time in seconds; null when no road was found. */
export async function roadBetween(from: Point, to: Point, signal?: AbortSignal): Promise<{ points: Array<[number, number]>; metres: number; seconds: number } | null> {
  try {
    const response = await fetch(`${SERVICE}/${from.lng},${from.lat};${to.lng},${to.lat}?overview=full&geometries=geojson`, { signal });
    if (!response.ok) return null;
    const data = (await response.json()) as { routes?: Array<{ geometry: { coordinates: Array<[number, number]> }; distance: number; duration: number }> };
    const route = data.routes?.[0];
    if (!route?.geometry?.coordinates?.length) return null;
    return { points: route.geometry.coordinates.map(([lng, lat]) => [lat, lng] as [number, number]), metres: route.distance, seconds: route.duration };
  } catch {
    return null;
  }
}

/** Straight-line distance in metres, to decide whether the rider has moved enough to ask for the road again. */
export function metresApart(a: Point, b: Point): number {
  const rad = Math.PI / 180;
  const x = (b.lng - a.lng) * rad * Math.cos(((a.lat + b.lat) / 2) * rad);
  const y = (b.lat - a.lat) * rad;
  return Math.sqrt(x * x + y * y) * 6_371_000;
}
