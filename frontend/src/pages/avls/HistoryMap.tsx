import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { MapContainer, TileLayer, Polyline, Marker, CircleMarker, Popup } from "react-leaflet";
import L from "leaflet";
import markerIconPng from "leaflet/dist/images/marker-icon.png";
import markerShadowPng from "leaflet/dist/images/marker-shadow.png";
import { getVehicles, getVehicleHistory } from "../../api";
import { format, subDays } from "date-fns";

const icon = L.icon({ iconUrl: markerIconPng, shadowUrl: markerShadowPng, iconSize: [25, 41], iconAnchor: [12, 41] });

export default function HistoryMap() {
  const yesterday = format(subDays(new Date(), 1), "yyyy-MM-dd");
  const [vehicleId, setVehicleId] = useState<number | "">("");
  const [dateStr, setDateStr] = useState(yesterday);
  const [submitted, setSubmitted] = useState(false);

  const { data: vehicles } = useQuery({ queryKey: ["vehicles"], queryFn: () => getVehicles() });

  const { data: pings, isFetching } = useQuery({
    queryKey: ["history", vehicleId, dateStr],
    queryFn: () => getVehicleHistory(vehicleId as number, dateStr),
    enabled: submitted && !!vehicleId,
  });

  const positions = pings?.map((p): [number, number] => [p.lat, p.lng]) ?? [];
  const center: [number, number] = positions.length > 0 ? positions[Math.floor(positions.length / 2)] : [28.61, 77.35];

  return (
    <div className="p-6">
      <h1 className="text-xl font-bold text-gray-900 mb-4">Trip History</h1>

      <div className="bg-white border rounded-xl p-4 mb-4 flex flex-wrap gap-4 items-end">
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Vehicle</label>
          <select
            value={vehicleId}
            onChange={(e) => { setVehicleId(e.target.value ? Number(e.target.value) : ""); setSubmitted(false); }}
            className="border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">Select vehicle</option>
            {vehicles?.map((v) => (
              <option key={v.id} value={v.id}>{v.reg_no}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Date</label>
          <input
            type="date"
            value={dateStr}
            onChange={(e) => { setDateStr(e.target.value); setSubmitted(false); }}
            className="border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <button
          onClick={() => setSubmitted(true)}
          disabled={!vehicleId}
          className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
        >
          {isFetching ? "Loading..." : "Show trip"}
        </button>

        {pings && (
          <p className="text-sm text-gray-500 self-center">
            {pings.length} pings
            {pings.length > 0 && ` · ${format(new Date(pings[0].ts), "HH:mm")} – ${format(new Date(pings[pings.length - 1].ts), "HH:mm")}`}
          </p>
        )}
      </div>

      <div className="bg-white border rounded-xl overflow-hidden" style={{ height: "calc(100vh - 280px)" }}>
        <MapContainer center={center} zoom={12} style={{ height: "100%", width: "100%" }}>
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          {positions.length > 1 && (
            <Polyline positions={positions} color="#2563eb" weight={3} opacity={0.8} />
          )}
          {positions.length > 0 && (
            <>
              <Marker position={positions[0]} icon={icon}>
                <Popup>Start: {pings && format(new Date(pings[0].ts), "HH:mm:ss")}</Popup>
              </Marker>
              <CircleMarker center={positions[positions.length - 1]} radius={8} color="#dc2626">
                <Popup>End: {pings && format(new Date(pings[pings.length - 1].ts), "HH:mm:ss")}</Popup>
              </CircleMarker>
            </>
          )}
          {!submitted && (
            <div style={{ position: "absolute", top: "50%", left: "50%", transform: "translate(-50%,-50%)", zIndex: 1000 }}
              className="bg-white px-4 py-2 rounded-lg shadow text-sm text-gray-500">
              Select a vehicle and date to view the trip
            </div>
          )}
        </MapContainer>
      </div>
    </div>
  );
}
