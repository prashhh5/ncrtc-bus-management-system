import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from "react-leaflet";
import L from "leaflet";
import { getLiveVehicles, getDepots, getRecentPings } from "../../api";
import type { LiveVehicle, Depot } from "../../types";
import { format } from "date-fns";

// Fix leaflet default marker icons with vite
import markerIconPng from "leaflet/dist/images/marker-icon.png";
import markerShadowPng from "leaflet/dist/images/marker-shadow.png";

const defaultIcon = L.icon({
  iconUrl: markerIconPng,
  shadowUrl: markerShadowPng,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
});

const activeIcon = L.icon({
  iconUrl: markerIconPng,
  shadowUrl: markerShadowPng,
  iconSize: [28, 46],
  iconAnchor: [14, 46],
  popupAnchor: [1, -38],
  className: "hue-rotate-[200deg]",
});

function RecenterMap({ lat, lng }: { lat: number; lng: number }) {
  const map = useMap();
  useEffect(() => { map.setView([lat, lng], 13); }, [lat, lng]);
  return null;
}

export default function LiveMap() {
  const [selectedDepotId, setSelectedDepotId] = useState<number | undefined>();
  const [selectedVehicle, setSelectedVehicle] = useState<LiveVehicle | null>(null);

  const { data: depots } = useQuery({ queryKey: ["depots"], queryFn: getDepots });
  const { data: vehicles, dataUpdatedAt } = useQuery({
    queryKey: ["live", selectedDepotId],
    queryFn: () => getLiveVehicles(selectedDepotId),
    refetchInterval: 5000,
  });

  const { data: trail } = useQuery({
    queryKey: ["trail", selectedVehicle?.vehicle_id],
    queryFn: () => getRecentPings(selectedVehicle!.vehicle_id, 30),
    enabled: !!selectedVehicle,
    refetchInterval: 5000,
  });

  const center: [number, number] = [28.6100, 77.3500];

  return (
    <div className="flex h-full">
      {/* Map */}
      <div className="flex-1 relative">
        <MapContainer center={center} zoom={12} style={{ height: "100%", width: "100%" }}>
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          {vehicles?.map((v) => (
            <Marker
              key={v.vehicle_id}
              position={[v.lat, v.lng]}
              icon={selectedVehicle?.vehicle_id === v.vehicle_id ? activeIcon : defaultIcon}
              eventHandlers={{ click: () => setSelectedVehicle(v) }}
            >
              <Popup>
                <strong>{v.reg_no}</strong><br />
                {v.route_name ?? "No route"}<br />
                {v.speed_kmh.toFixed(0)} km/h
              </Popup>
            </Marker>
          ))}
          {trail && trail.length > 1 && (
            <Polyline
              positions={trail.map((p) => [p.lat, p.lng])}
              color="#2563eb"
              weight={3}
              opacity={0.7}
            />
          )}
        </MapContainer>

        {/* Filters bar */}
        <div className="absolute top-3 left-3 z-[1000] bg-white rounded-lg shadow px-3 py-2 flex items-center gap-3">
          <label className="text-xs text-gray-600 font-medium">Depot</label>
          <select
            value={selectedDepotId ?? ""}
            onChange={(e) => setSelectedDepotId(e.target.value ? Number(e.target.value) : undefined)}
            className="text-sm border rounded px-2 py-1 focus:outline-none"
          >
            <option value="">All depots</option>
            {depots?.map((d) => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>
          <span className="text-xs text-gray-400">
            {vehicles?.length ?? 0} vehicles
          </span>
          <span className="text-xs text-green-600 font-medium animate-pulse">● live</span>
        </div>
      </div>

      {/* Sidebar */}
      {selectedVehicle && (
        <div className="w-72 bg-white border-l flex flex-col overflow-y-auto">
          <div className="p-4 border-b flex items-center justify-between">
            <h3 className="font-semibold text-gray-800">{selectedVehicle.reg_no}</h3>
            <button
              onClick={() => setSelectedVehicle(null)}
              className="text-gray-400 hover:text-gray-600 text-lg leading-none"
            >
              ×
            </button>
          </div>

          <div className="p-4 space-y-3 text-sm">
            <Row label="Depot" value={selectedVehicle.depot_name} />
            <Row label="Driver" value={selectedVehicle.driver_name ?? "Not assigned"} />
            <Row label="Route" value={selectedVehicle.route_name ?? "No route"} />
            <Row label="Speed" value={`${selectedVehicle.speed_kmh.toFixed(0)} km/h`} />
            <Row label="Status" value={selectedVehicle.status} />
            <Row label="Last ping" value={format(new Date(selectedVehicle.ts), "HH:mm:ss")} />
            <Row label="Position" value={`${selectedVehicle.lat.toFixed(4)}, ${selectedVehicle.lng.toFixed(4)}`} />
          </div>

          <div className="px-4 pb-4">
            <p className="text-xs font-medium text-gray-500 mb-1">Last 30 min trail</p>
            <p className="text-xs text-gray-400">{trail?.length ?? 0} pings</p>
          </div>
        </div>
      )}
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <span className="text-gray-500">{label}</span>
      <span className="font-medium text-gray-800 text-right">{value}</span>
    </div>
  );
}
