import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { createIncident, getDepots, getVehicles } from "../../api";
import { useAuthStore } from "../../store/authStore";

export default function RaiseIncident() {
  const user = useAuthStore((s) => s.user);
  const navigate = useNavigate();

  const [type, setType] = useState("breakdown");
  const [severity, setSeverity] = useState("P2");
  const [description, setDescription] = useState("");
  const [depotId, setDepotId] = useState<number>(user?.depot_id ?? 0);
  const [vehicleId, setVehicleId] = useState<number | "">("");
  const [error, setError] = useState("");

  const { data: depots } = useQuery({ queryKey: ["depots"], queryFn: getDepots });
  const { data: vehicles } = useQuery({ queryKey: ["vehicles", depotId], queryFn: () => getVehicles(depotId || undefined) });

  const mutation = useMutation({
    mutationFn: createIncident,
    onSuccess: (inc) => navigate(`/incidents/${inc.id}`),
    onError: (e: any) => setError(e?.response?.data?.detail ?? "Failed to raise incident"),
  });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!depotId) { setError("Select a depot"); return; }
    mutation.mutate({ type, severity, description, depot_id: depotId, vehicle_id: vehicleId || undefined });
  }

  return (
    <div className="p-6 max-w-lg">
      <h1 className="text-xl font-bold text-gray-900 mb-6">Raise Incident</h1>

      <form onSubmit={handleSubmit} className="bg-white border rounded-xl p-5 space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Type</label>
            <select value={type} onChange={(e) => setType(e.target.value)} className="input">
              <option value="breakdown">Breakdown</option>
              <option value="accident">Accident</option>
              <option value="complaint">Complaint</option>
              <option value="other">Other</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Severity</label>
            <select value={severity} onChange={(e) => setSeverity(e.target.value)} className="input">
              <option value="P1">P1 - Critical</option>
              <option value="P2">P2 - Major</option>
              <option value="P3">P3 - Minor</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Depot</label>
          <select value={depotId} onChange={(e) => setDepotId(Number(e.target.value))} className="input" required>
            <option value="">Select depot</option>
            {depots?.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Vehicle (optional)</label>
          <select value={vehicleId} onChange={(e) => setVehicleId(e.target.value ? Number(e.target.value) : "")} className="input">
            <option value="">Not vehicle-specific</option>
            {vehicles?.map((v) => <option key={v.id} value={v.id}>{v.reg_no}</option>)}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
          <textarea value={description} onChange={(e) => setDescription(e.target.value)}
            rows={4} required placeholder="Describe the incident..."
            className="input resize-none" />
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}

        <div className="flex gap-3">
          <button type="submit" disabled={mutation.isPending} className="btn-primary">
            {mutation.isPending ? "Raising..." : "Raise incident"}
          </button>
          <button type="button" onClick={() => navigate("/incidents")} className="btn-secondary">
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
