export interface MapCenter {
  lat: number;
  lng: number;
}

/**
 * Converts a stored Google Maps URL, coordinate link, or plain address into a
 * reliable embeddable Google Maps iframe URL.
 */
export function buildGoogleMapsEmbedUrl(
  rawMapValue: string | null | undefined,
  fallbackQuery: string
): string {
  const trimmed = (rawMapValue || "").trim();
  const safeFallback = fallbackQuery.trim() || "Tokyo, Japan";

  if (!trimmed) {
    return `https://maps.google.com/maps?q=${encodeURIComponent(safeFallback)}&z=15&output=embed`;
  }

  const isHttpUrl = /^https?:\/\//i.test(trimmed);
  if (!isHttpUrl) {
    return `https://maps.google.com/maps?q=${encodeURIComponent(trimmed)}&z=15&output=embed`;
  }

  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    const isGoogleHost =
      host === "google.com" ||
      host.endsWith(".google.com") ||
      host === "maps.google.com";

    // Preserve already-embeddable URLs.
    if (
      isGoogleHost &&
      (parsed.pathname.includes("/maps/embed") ||
        parsed.searchParams.get("output") === "embed")
    ) {
      return trimmed;
    }

    // Extract explicit query parameter (?q=... or ?query=...).
    const qParam =
      parsed.searchParams.get("q") || parsed.searchParams.get("query");
    if (qParam && qParam.trim()) {
      return `https://maps.google.com/maps?q=${encodeURIComponent(qParam.trim())}&z=15&output=embed`;
    }

    // Extract @lat,lng coordinates from Google Maps URLs.
    const coordMatch = trimmed.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
    if (coordMatch) {
      const coords = `${coordMatch[1]},${coordMatch[2]}`;
      return `https://maps.google.com/maps?q=${encodeURIComponent(coords)}&z=15&output=embed`;
    }

    // Extract place name from /maps/place/<name>/...
    const placeMatch = parsed.pathname.match(/\/maps\/place\/([^/]+)/i);
    if (placeMatch && placeMatch[1]) {
      const place = decodeURIComponent(placeMatch[1].replace(/\+/g, " "));
      return `https://maps.google.com/maps?q=${encodeURIComponent(place)}&z=15&output=embed`;
    }
  } catch {
    // Fall back to the plain address query if URL parsing fails.
  }

  // Shortlinks (e.g. maps.app.goo.gl) cannot be embedded directly via ?q=.
  return `https://maps.google.com/maps?q=${encodeURIComponent(safeFallback)}&z=15&output=embed`;
}

/**
 * Triggers a Google Maps resize and optional re-center so tiles paint across
 * the entire container after mount, visibility toggles, or viewport changes.
 */
export function triggerGoogleMapResize(
  mapInstance: any,
  mapsApi: any,
  center?: MapCenter
): void {
  if (!mapInstance || !mapsApi?.event?.trigger) return;
  const currentCenter = center || mapInstance.getCenter?.();
  mapsApi.event.trigger(mapInstance, "resize");
  if (currentCenter && mapInstance.setCenter) {
    mapInstance.setCenter(currentCenter);
  }
}
