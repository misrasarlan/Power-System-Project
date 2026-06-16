/**
 * geocode.ts
 * ----------
 * OpenStreetMap **Nominatim** tabanlı basit geocoding yardımcıları.
 * Ücretsiz, anahtar gerektirmez. Nominatim kullanım politikası gereği
 * istekler debounce'lanmalı (≤ ~1 req/sn) — bu yüzden arama kutusunda
 * debounce uygulanır.
 */

const NOMINATIM = "https://nominatim.openstreetmap.org";

export type GeoResult = {
  lat: number;
  lon: number;
  displayName: string;
  city: string | null;
  country: string | null;
};

type NominatimAddress = {
  city?: string;
  town?: string;
  village?: string;
  province?: string;
  state?: string;
  country?: string;
};

function pickCity(a: NominatimAddress | undefined): string | null {
  if (!a) return null;
  return a.city ?? a.town ?? a.village ?? a.province ?? a.state ?? null;
}

/** Serbest metin araması -> en fazla 5 sonuç. */
export async function searchPlaces(query: string): Promise<GeoResult[]> {
  const q = query.trim();
  if (q.length < 2) return [];

  const url =
    `${NOMINATIM}/search?format=json&addressdetails=1&limit=5` +
    `&accept-language=tr&q=${encodeURIComponent(q)}`;

  const resp = await fetch(url, { headers: { Accept: "application/json" } });
  if (!resp.ok) throw new Error(`Geocoding hatası (HTTP ${resp.status})`);

  const data = (await resp.json()) as Array<{
    lat: string;
    lon: string;
    display_name: string;
    address?: NominatimAddress;
  }>;

  return data.map((d) => ({
    lat: parseFloat(d.lat),
    lon: parseFloat(d.lon),
    displayName: d.display_name,
    city: pickCity(d.address),
    country: d.address?.country ?? null,
  }));
}

/** Koordinattan adres (haritaya tıklayınca konum adını öğrenmek için). */
export async function reverseGeocode(
  lat: number,
  lon: number
): Promise<GeoResult | null> {
  const url =
    `${NOMINATIM}/reverse?format=json&addressdetails=1&zoom=12` +
    `&accept-language=tr&lat=${lat}&lon=${lon}`;

  try {
    const resp = await fetch(url, { headers: { Accept: "application/json" } });
    if (!resp.ok) return null;
    const d = (await resp.json()) as {
      display_name?: string;
      address?: NominatimAddress;
    };
    if (!d.display_name) return null;
    return {
      lat,
      lon,
      displayName: d.display_name,
      city: pickCity(d.address),
      country: d.address?.country ?? null,
    };
  } catch {
    return null; // reverse geocoding kritik değil; sessizce geç
  }
}
