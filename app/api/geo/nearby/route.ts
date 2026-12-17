import { NextRequest, NextResponse } from "next/server";

interface NearbyPlace {
  id: string;
  name: string;
  facilityType?: string;
  address: string;
  phone: string;
  lat: number;
  lng: number;
  distKm: number;
  etaMins: number;
  open24x7: boolean;
  source: "osm";
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Fast and reliable public Overpass mirrors (maps.mail.ru works reliably on this network)
const OVERPASS_MIRRORS = [
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
  "https://overpass-api.de/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];

// Simple in-memory cache (10 min TTL) so repeat lookups / tab switches are instant
const nearbyCache = new Map<string, { places: NearbyPlace[]; ts: number }>();
const CACHE_TTL_MS = 10 * 60 * 1000;

async function queryMirror(ep: string, query: string): Promise<any[]> {
  const url = ep + "?data=" + encodeURIComponent(query);
  const res = await fetch(url, {
    method: "GET",
    headers: {
      "User-Agent": "YourAIDoctor/1.0 (Emergency Medical Locator; contact@youraidoctor.app)",
      Accept: "application/json",
    },
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const text = await res.text();
  if (!text.trim().startsWith("{")) throw new Error("Non-JSON Overpass response");
  const json = JSON.parse(text);
  if (!Array.isArray(json.elements) || json.elements.length === 0) {
    throw new Error("Empty results");
  }
  return json.elements;
}

async function fetchNominatimPlaces(
  lat: number,
  lng: number,
  type: "hospital" | "pharmacy",
): Promise<NearbyPlace[]> {
  const delta = 0.12; // ~13km bounding box
  const viewbox = `${lng - delta},${lat + delta},${lng + delta},${lat - delta}`;
  const queries = type === "pharmacy" ? ["pharmacy"] : ["hospital", "clinic"];

  const responses = await Promise.all(
    queries.map(async (q) => {
      const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=json&limit=12&addressdetails=1&bounded=1&viewbox=${viewbox}`;
      const res = await fetch(url, {
        headers: {
          "User-Agent": "YourAIDoctor/1.0 (Emergency Medical Locator; contact@youraidoctor.app)",
          Accept: "application/json",
        },
        signal: AbortSignal.timeout(6000),
      });
      if (!res.ok) return [];
      const arr = await res.json();
      return Array.isArray(arr) ? arr.map((item) => ({ ...item, _q: q })) : [];
    }),
  );

  const flat = responses.flat();
  const seen = new Set<string>();
  const out: NearbyPlace[] = [];

  for (const el of flat) {
    const eLat = parseFloat(el.lat);
    const eLng = parseFloat(el.lon);
    if (isNaN(eLat) || isNaN(eLng)) continue;

    const name =
      el.name ||
      (typeof el.display_name === "string" ? el.display_name.split(",")[0].trim() : "") ||
      (type === "pharmacy" ? "Pharmacy / Chemist" : "Hospital / Clinic");
    const dedupKey = `${name.toLowerCase()}:${eLat.toFixed(3)}:${eLng.toFixed(3)}`;
    if (seen.has(dedupKey)) continue;
    seen.add(dedupKey);

    const addrObj = el.address || {};
    const addrParts = [
      addrObj.road || addrObj.neighbourhood || addrObj.suburb,
      addrObj.city || addrObj.town || addrObj.village || addrObj.state_district,
    ].filter(Boolean);
    const address =
      addrParts.length > 0
        ? addrParts.join(", ")
        : (typeof el.display_name === "string"
            ? el.display_name.split(",").slice(1, 4).join(", ").trim()
            : "") || "Nearby Medical Facility";

    const facilityType =
      type === "pharmacy"
        ? "Pharmacy"
        : el._q === "clinic" || el.type === "clinic"
          ? "Clinic"
          : "Hospital";

    const dist = haversineKm(lat, lng, eLat, eLng);
    out.push({
      id: String(el.place_id || el.osm_id || `${eLat}-${eLng}`),
      name,
      facilityType,
      address,
      phone: "108 / 112",
      lat: eLat,
      lng: eLng,
      distKm: parseFloat(dist.toFixed(2)),
      etaMins: Math.max(1, Math.round(dist * 3 + 1)),
      open24x7: facilityType === "Hospital",
      source: "osm",
    });
  }

  return out.sort((a, b) => a.distKm - b.distKm).slice(0, 12);
}

async function fetchOverpassPlaces(lat: number, lng: number, type: "hospital" | "pharmacy"): Promise<NearbyPlace[]> {
  const cacheKey = `${type}:${lat.toFixed(2)}:${lng.toFixed(2)}`;
  const hit = nearbyCache.get(cacheKey);
  if (hit && Date.now() - hit.ts < CACHE_TTL_MS) {
    return hit.places;
  }

  const r = 15000; // 15 km radius
  const hq = `[out:json][timeout:10];(node["amenity"="hospital"](around:${r},${lat},${lng});way["amenity"="hospital"](around:${r},${lat},${lng});node["amenity"="clinic"](around:${r},${lat},${lng});way["amenity"="clinic"](around:${r},${lat},${lng}););out center 25;`;
  const pq = `[out:json][timeout:10];(node["amenity"="pharmacy"](around:${r},${lat},${lng});way["amenity"="pharmacy"](around:${r},${lat},${lng});node["shop"="chemist"](around:${r},${lat},${lng}););out center 25;`;
  const query = type === "pharmacy" ? pq : hq;

  const overpassPromise = Promise.any(OVERPASS_MIRRORS.map((ep) => queryMirror(ep, query))).then((elements) =>
    elements
      .map((el: any): NearbyPlace | null => {
        const eLat = el.lat ?? el.center?.lat;
        const eLng = el.lon ?? el.center?.lon;
        if (!eLat || !eLng) return null;

        const amenity = el.tags?.amenity || el.tags?.healthcare || "";
        const facilityType =
          type === "pharmacy" ? "Pharmacy" : amenity === "clinic" ? "Clinic" : "Hospital";

        const name =
          el.tags?.["name:en"] ||
          el.tags?.["name"] ||
          el.tags?.["alt_name"] ||
          el.tags?.["official_name"] ||
          (type === "pharmacy" ? "Pharmacy / Chemist" : `${facilityType} Center`);

        const addrParts = [
          el.tags?.["addr:housename"],
          el.tags?.["addr:street"],
          el.tags?.["addr:suburb"] || el.tags?.["addr:neighbourhood"],
          el.tags?.["addr:city"] || el.tags?.["addr:town"] || el.tags?.["addr:village"],
        ].filter(Boolean);

        const address =
          addrParts.length > 0
            ? addrParts.join(", ")
            : el.tags?.["description"] || (type === "pharmacy" ? "Local Medical Store" : `Nearby ${facilityType}`);

        const phone =
          el.tags?.["phone"] ||
          el.tags?.["contact:phone"] ||
          el.tags?.["telephone"] ||
          el.tags?.["contact:mobile"] ||
          "108 / 112";

        const dist = haversineKm(lat, lng, eLat, eLng);

        return {
          id: String(el.id),
          name,
          facilityType,
          address,
          phone,
          lat: eLat,
          lng: eLng,
          distKm: parseFloat(dist.toFixed(2)),
          etaMins: Math.max(1, Math.round(dist * 3 + 1)),
          open24x7: el.tags?.["opening_hours"] === "24/7" || facilityType === "Hospital",
          source: "osm",
        };
      })
      .filter((p): p is NearbyPlace => p !== null)
      .sort((a, b) => a.distKm - b.distKm)
      .slice(0, 12),
  );

  const nominatimPromise = fetchNominatimPlaces(lat, lng, type).then((list) => {
    if (list.length === 0) throw new Error("Empty nominatim results");
    return list;
  });

  let places: NearbyPlace[] = [];
  try {
    places = await Promise.any([overpassPromise, nominatimPromise]);
  } catch (e) {
    console.warn("[geo/nearby] Both Overpass and Nominatim failed:", e);
  }

  if (places.length > 0) {
    nearbyCache.set(cacheKey, { places, ts: Date.now() });
  }
  return places;
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const lat = parseFloat(searchParams.get("lat") ?? "");
  const lng = parseFloat(searchParams.get("lng") ?? "");
  const type = (searchParams.get("type") ?? "hospital") as "hospital" | "pharmacy";

  if (isNaN(lat) || isNaN(lng)) {
    return NextResponse.json({ error: "Invalid lat/lng" }, { status: 400 });
  }

  try {
    const places = await fetchOverpassPlaces(lat, lng, type);
    return NextResponse.json({ places, source: "osm" }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.warn("[geo/nearby] Free OSM search query returned 0 results or timed out:", err);
    return NextResponse.json({ places: [], source: "osm" }, { headers: { "Cache-Control": "no-store" } });
  }
}
