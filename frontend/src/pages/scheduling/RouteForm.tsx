import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useQuery, useMutation } from "@tanstack/react-query";
import { getDepots, getStops, createRoute, updateRoute, getRoute } from "../../api";

interface StopEntry { stop_id: number; sequence: number; planned_offset_min: number }

export default function RouteForm() {
  const { id } = useParams<{ id: string }>();
  const isEdit = !!id;
  const navigate = useNavigate();

  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [depotId, setDepotId] = useState<number | "">("");
  const [stops, setStops] = useState<StopEntry[]>([]);
  const [error, setError] = useState("");

  const { data: depots } = useQuery({ queryKey: ["depots"], queryFn: getDepots });
  const { data: allStops } = useQuery({ queryKey: ["stops"], queryFn: getStops });
  const { data: existing } = useQuery({
    queryKey: ["route", id],
    queryFn: () => getRoute(Number(id)),
    enabled: isEdit,
  });

  useEffect(() => {
    if (existing) {
      setCode(existing.code);
      setName(existing.name);
      setDepotId(existing.depot_id);
      setStops(existing.stops.map((s) => ({
        stop_id: s.stop_id,
        sequence: s.sequence,
        planned_offset_min: s.planned_offset_min,
      })));
    }
  }, [existing]);

  const mutation = useMutation({
    mutationFn: (data: object) => isEdit ? updateRoute(Number(id), data) : createRoute(data),
    onSuccess: () => navigate("/scheduling/routes"),
    onError: (e: any) => setError(e?.response?.data?.detail ?? "Something went wrong"),
  });

  function addStop() {
    const seq = stops.length;
    const lastOffset = stops[stops.length - 1]?.planned_offset_min ?? 0;
    setStops([...stops, { stop_id: allStops?.[0]?.id ?? 0, sequence: seq, planned_offset_min: lastOffset + 10 }]);
  }

  function removeStop(idx: number) {
    setStops(stops.filter((_, i) => i !== idx).map((s, i) => ({ ...s, sequence: i })));
  }

  function updateStop(idx: number, field: keyof StopEntry, val: number) {
    setStops(stops.map((s, i) => i === idx ? { ...s, [field]: val } : s));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!depotId) { setError("Select a depot"); return; }
    mutation.mutate({ code, name, depot_id: depotId, stops });
  }

  return (
    <div className="p-6 max-w-2xl">
      <h1 className="text-xl font-bold text-gray-900 mb-6">{isEdit ? "Edit Route" : "New Route"}</h1>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Route Code</label>
            <input value={code} onChange={(e) => setCode(e.target.value)} required
              placeholder="NE-001" disabled={isEdit}
              className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-50" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Route Name</label>
            <input value={name} onChange={(e) => setName(e.target.value)} required
              placeholder="Noida Sec 37 – Anand Vihar"
              className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Depot</label>
          <select value={depotId} onChange={(e) => setDepotId(Number(e.target.value))} required
            className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
            <option value="">Select depot</option>
            {depots?.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </div>

        {/* Stops */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="block text-sm font-medium text-gray-700">Stops</label>
            <button type="button" onClick={addStop}
              className="text-xs text-blue-600 hover:underline">+ Add stop</button>
          </div>
          <div className="space-y-2">
            {stops.map((s, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <span className="text-xs text-gray-400 w-4">{idx + 1}.</span>
                <select value={s.stop_id} onChange={(e) => updateStop(idx, "stop_id", Number(e.target.value))}
                  className="flex-1 border rounded px-2 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-blue-500">
                  {allStops?.map((st) => <option key={st.id} value={st.id}>{st.name}</option>)}
                </select>
                <input type="number" value={s.planned_offset_min} min={0}
                  onChange={(e) => updateStop(idx, "planned_offset_min", Number(e.target.value))}
                  className="w-20 border rounded px-2 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
                  placeholder="min" title="Offset (minutes from start)" />
                <button type="button" onClick={() => removeStop(idx)}
                  className="text-red-400 hover:text-red-600 text-sm">×</button>
              </div>
            ))}
            {stops.length === 0 && <p className="text-sm text-gray-400">No stops added yet</p>}
          </div>
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}

        <div className="flex gap-3 pt-2">
          <button type="submit" disabled={mutation.isPending}
            className="bg-blue-600 text-white px-6 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50">
            {mutation.isPending ? "Saving..." : isEdit ? "Save changes" : "Create route"}
          </button>
          <button type="button" onClick={() => navigate("/scheduling/routes")}
            className="px-6 py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-100">
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
