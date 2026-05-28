import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { format, addDays, startOfWeek } from "date-fns";
import { getDuties, getDepots, getUsers, getVehicles, getRoutes, createDuty, publishBatch } from "../../api";
import { useAuthStore } from "../../store/authStore";
import type { Duty } from "../../types";

export default function Roster() {
  const user = useAuthStore((s) => s.user);
  const qc = useQueryClient();
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date(), { weekStartsOn: 1 }));
  const [depotFilter, setDepotFilter] = useState<number | "">(user?.depot_id ?? "");
  const [showForm, setShowForm] = useState(false);

  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const dateFrom = format(weekStart, "yyyy-MM-dd");
  const dateTo = format(addDays(weekStart, 6), "yyyy-MM-dd");

  const { data: depots } = useQuery({ queryKey: ["depots"], queryFn: getDepots });
  const { data: duties, isLoading } = useQuery({
    queryKey: ["duties", dateFrom, dateTo, depotFilter],
    queryFn: () => getDuties({ date_from: dateFrom, date_to: dateTo, depot_id: depotFilter || undefined }),
  });

  const { data: drivers } = useQuery({
    queryKey: ["users-drivers", depotFilter],
    queryFn: () => getUsers({ role: "driver", depot_id: depotFilter || undefined }),
  });

  const publishMutation = useMutation({
    mutationFn: publishBatch,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["duties"] }),
  });

  const draftIds = duties?.filter((d) => d.status === "draft").map((d) => d.id) ?? [];

  function getDutiesForDriver(driverId: number, day: Date) {
    const dayStr = format(day, "yyyy-MM-dd");
    return duties?.filter((d) => d.driver_id === driverId && d.date === dayStr) ?? [];
  }

  const statusColors: Record<string, string> = {
    draft:        "bg-yellow-50 text-yellow-700 border border-yellow-200",
    published:    "bg-blue-50 text-blue-700 border border-blue-200",
    acknowledged: "bg-green-50 text-green-700 border border-green-200",
    completed:    "bg-gray-50 text-gray-500 border border-gray-200",
  };

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-xl font-bold text-gray-900">Roster</h1>
        <div className="flex gap-2">
          {draftIds.length > 0 && (
            <button
              onClick={() => publishMutation.mutate(draftIds)}
              disabled={publishMutation.isPending}
              className="bg-green-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-green-700 disabled:opacity-50"
            >
              {publishMutation.isPending ? "Publishing..." : `Publish ${draftIds.length} draft${draftIds.length !== 1 ? "s" : ""}`}
            </button>
          )}
          <button onClick={() => setShowForm(true)}
            className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700">
            + Assign duty
          </button>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap gap-3 mb-4">
        <button onClick={() => setWeekStart(addDays(weekStart, -7))}
          className="border px-3 py-1.5 rounded text-sm hover:bg-gray-50">← Prev</button>
        <span className="text-sm text-gray-600 self-center font-medium">
          {format(weekStart, "d MMM")} – {format(addDays(weekStart, 6), "d MMM yyyy")}
        </span>
        <button onClick={() => setWeekStart(addDays(weekStart, 7))}
          className="border px-3 py-1.5 rounded text-sm hover:bg-gray-50">Next →</button>

        {user?.role === "admin" && (
          <select value={depotFilter} onChange={(e) => setDepotFilter(e.target.value ? Number(e.target.value) : "")}
            className="border rounded-lg px-3 py-1.5 text-sm ml-2">
            <option value="">All depots</option>
            {depots?.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        )}
      </div>

      {/* Roster grid */}
      <div className="bg-white border rounded-xl overflow-auto">
        {isLoading ? (
          <div className="p-8 text-center text-gray-400">Loading...</div>
        ) : (
          <table className="w-full text-xs min-w-[900px]">
            <thead className="bg-gray-50 border-b sticky top-0">
              <tr>
                <th className="text-left px-3 py-2.5 font-medium text-gray-600 w-36">Driver</th>
                {weekDays.map((day) => (
                  <th key={day.toISOString()} className={`text-center px-2 py-2.5 font-medium ${
                    format(day, "yyyy-MM-dd") === format(new Date(), "yyyy-MM-dd")
                      ? "text-blue-700 bg-blue-50"
                      : "text-gray-600"
                  }`}>
                    <div>{format(day, "EEE")}</div>
                    <div className="font-normal text-gray-400">{format(day, "d MMM")}</div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {drivers?.slice(0, 20).map((driver) => (
                <tr key={driver.id} className="hover:bg-gray-50">
                  <td className="px-3 py-2 font-medium text-gray-700 truncate max-w-[140px]">
                    {driver.full_name}
                  </td>
                  {weekDays.map((day) => {
                    const dayDuties = getDutiesForDriver(driver.id, day);
                    return (
                      <td key={day.toISOString()} className="px-1 py-1 text-center">
                        {dayDuties.map((d) => (
                          <div key={d.id} className={`rounded px-1 py-0.5 text-xs mb-0.5 truncate ${statusColors[d.status] ?? ""}`}>
                            {d.route?.code ?? `R#${d.route_id}`} {d.start_time}
                          </div>
                        ))}
                      </td>
                    );
                  })}
                </tr>
              ))}
              {(!drivers || drivers.length === 0) && (
                <tr><td colSpan={8} className="text-center py-8 text-gray-400">No drivers found</td></tr>
              )}
            </tbody>
          </table>
        )}
      </div>

      {showForm && (
        <AssignDutyModal
          depotId={depotFilter || user?.depot_id || 0}
          onClose={() => setShowForm(false)}
          onSuccess={() => { setShowForm(false); qc.invalidateQueries({ queryKey: ["duties"] }); }}
        />
      )}
    </div>
  );
}

function AssignDutyModal({ depotId, onClose, onSuccess }: { depotId: number; onClose: () => void; onSuccess: () => void }) {
  const [date, setDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [vehicleId, setVehicleId] = useState<number | "">("");
  const [driverId, setDriverId] = useState<number | "">("");
  const [routeId, setRouteId] = useState<number | "">("");
  const [startTime, setStartTime] = useState("06:00");
  const [endTime, setEndTime] = useState("14:00");
  const [error, setError] = useState("");

  const { data: vehicles } = useQuery({ queryKey: ["vehicles", depotId], queryFn: () => getVehicles(depotId) });
  const { data: drivers } = useQuery({ queryKey: ["drivers", depotId], queryFn: () => getUsers({ role: "driver", depot_id: depotId }) });
  const { data: routes } = useQuery({ queryKey: ["routes", depotId], queryFn: () => getRoutes(depotId) });

  const mutation = useMutation({
    mutationFn: createDuty,
    onSuccess,
    onError: (e: any) => setError(e?.response?.data?.detail ?? "Failed to create duty"),
  });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!vehicleId || !driverId || !routeId) { setError("Fill all required fields"); return; }
    mutation.mutate({ date, vehicle_id: vehicleId, driver_id: driverId, route_id: routeId, start_time: startTime, end_time: endTime, depot_id: depotId });
  }

  return (
    <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl shadow-xl p-6 w-full max-w-md">
        <h2 className="font-semibold text-gray-900 mb-4">Assign Duty</h2>
        <form onSubmit={handleSubmit} className="space-y-3">
          <ModalField label="Date">
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)}
              className="input" required />
          </ModalField>
          <ModalField label="Driver">
            <select value={driverId} onChange={(e) => setDriverId(Number(e.target.value))} className="input" required>
              <option value="">Select driver</option>
              {drivers?.map((d) => <option key={d.id} value={d.id}>{d.full_name}</option>)}
            </select>
          </ModalField>
          <ModalField label="Vehicle">
            <select value={vehicleId} onChange={(e) => setVehicleId(Number(e.target.value))} className="input" required>
              <option value="">Select vehicle</option>
              {vehicles?.map((v) => <option key={v.id} value={v.id}>{v.reg_no}</option>)}
            </select>
          </ModalField>
          <ModalField label="Route">
            <select value={routeId} onChange={(e) => setRouteId(Number(e.target.value))} className="input" required>
              <option value="">Select route</option>
              {routes?.map((r) => <option key={r.id} value={r.id}>{r.code} – {r.name}</option>)}
            </select>
          </ModalField>
          <div className="grid grid-cols-2 gap-3">
            <ModalField label="Start time">
              <input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} className="input" />
            </ModalField>
            <ModalField label="End time">
              <input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} className="input" />
            </ModalField>
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <div className="flex gap-3 pt-2">
            <button type="submit" disabled={mutation.isPending}
              className="bg-blue-600 text-white px-5 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50">
              {mutation.isPending ? "Saving..." : "Create duty"}
            </button>
            <button type="button" onClick={onClose} className="px-5 py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-100">
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function ModalField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-xs font-medium text-gray-600 mb-1">{label}</label>
      {children}
    </div>
  );
}
