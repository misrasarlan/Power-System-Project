"use client";

import { useEffect } from "react";
import {
  MapContainer,
  TileLayer,
  Marker,
  useMapEvents,
  useMap,
} from "react-leaflet";
import L from "leaflet";

/**
 * MapPicker
 * ---------
 * Açık (light) temalı harita üzerinde konum seçimi.
 * - Haritaya tıklayınca lat/lon `onSelect` ile bildirilir.
 * - lat/lon prop'ları dışarıdan değişince (örn. arama) harita oraya uçar.
 */

// Leaflet'in varsayılan marker ikonları Next/Webpack ile bozuk gelir;
// CDN ikonlarıyla elle düzeltiyoruz.
const markerIcon = L.icon({
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

type LatLng = { lat: number; lon: number };

function ClickHandler({ onSelect }: { onSelect: (p: LatLng) => void }) {
  useMapEvents({
    click(e) {
      onSelect({ lat: e.latlng.lat, lon: e.latlng.lng });
    },
  });
  return null;
}

/** Dışarıdan gelen lat/lon değişince haritayı yumuşakça o noktaya taşır. */
function Recenter({ lat, lon }: { lat: number; lon: number }) {
  const map = useMap();
  useEffect(() => {
    map.flyTo([lat, lon], Math.max(map.getZoom(), 11), { duration: 0.8 });
  }, [lat, lon, map]);
  return null;
}

export default function MapPicker({
  lat,
  lon,
  onSelect,
}: {
  lat: number;
  lon: number;
  onSelect: (p: LatLng) => void;
}) {
  // İlk yüklemede Leaflet boyut hesabını tazele
  useEffect(() => {
    window.dispatchEvent(new Event("resize"));
  }, []);

  return (
    <MapContainer
      center={[lat, lon]}
      zoom={6}
      scrollWheelZoom={true}
      style={{ height: "100%", width: "100%" }}
    >
      {/* Açık / beyaz tema (CartoDB Positron) — temiz ve profesyonel */}
      <TileLayer
        attribution='&copy; OpenStreetMap, &copy; CARTO'
        url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
      />
      <Marker position={[lat, lon]} icon={markerIcon} />
      <ClickHandler onSelect={onSelect} />
      <Recenter lat={lat} lon={lon} />
    </MapContainer>
  );
}
