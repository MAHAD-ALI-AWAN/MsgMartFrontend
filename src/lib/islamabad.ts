// MsgMart's own delivery only runs in Islamabad for now. Same rule as the server's.
const BOX = { south: 33.45, north: 33.82, west: 72.8, east: 73.3 };

/** A map pin, when the shop has one, decides; without one, the city it wrote does. */
export function inIslamabad(city: string | null | undefined, lat?: number | null, lng?: number | null) {
  if (typeof lat === "number" && typeof lng === "number") return lat >= BOX.south && lat <= BOX.north && lng >= BOX.west && lng <= BOX.east;
  return /\bislamabad\b|\bisb\b/i.test(city ?? "");
}
