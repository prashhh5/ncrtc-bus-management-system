import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getIncident, updateIncidentStatus, assignIncident, getUsers } from "../../api";
import { format } from "date-fns";
import { useAuthStore } from "../../store/authStore";

const NEXT_STATUS: Record<string, string[]> = {
  open:         ["acknowledged", "in_progress"],
  acknowledged: ["in_progress"],
  in_progress:  ["resolved"],
  resolved:     ["closed"],
  closed:       [],
};

const STATUS_COLORS: Record<string, string> = {
  open:         "bg-red-100 text-red-700",
  acknowledged: "bg-yellow-100 text-yellow-700",
  in_progress:  "bg-blue-100 text-blue-700",
  resolved:     "bg-green-100 text-green-700",
  closed:       "bg-gray-100 text-gray-500",
};

export default function IncidentDetail() {
  const { id } = useParams<{ id: string }>();
  const user = useAuthStore((s) => s.user);
  const qc = useQueryClient();
  const [note, setNote] = useState("");
  const [assignTo, setAssignTo] = useState<number | "">("");
  const [showAssign, setShowAssign] = useState(false);

  const { data: incident, isLoading } = useQuery({
    queryKey: ["incident", id],
    queryFn: () => getIncident(Number(id)),
    refetchInterval: 8000,
  });

  const { data: managers } = useQuery({
    queryKey: ["users-mgr"],
    queryFn: () => getUsers({ role: "depot_manager" }),
    enabled: showAssign,
  });

  const statusMutation = useMutation({
    mutationFn: ({ newStatus, note }: { newStatus: string; note: string }) =>
      updateIncidentStatus(Number(id), newStatus, note),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["incident", id] }); setNote(""); },
  });

  const assignMutation = useMutation({
    mutationFn: (userId: number) => assignIncident(Number(id), userId),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["incident", id] }); setShowAssign(false); },
  });

  if (isLoading) return <div className="p-8 text-center text-gray-400">Loading...</div>;
  if (!incident) return <div className="p-8 text-center text-gray-400">Incident not found</div>;

  const nextStatuses = NEXT_STATUS[incident.status] ?? [];
  const canManage = user?.role !== "driver" && user?.role !== "conductor";

  return (
    <div className="p-6 max-w-3xl">
      <div className="flex items-start justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Incident #{incident.id}</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Raised by {incident.raiser?.full_name} on {format(new Date(incident.created_at), "d MMM yyyy HH:mm")}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className={`text-xs font-bold px-2 py-1 rounded badge-${incident.severity.toLowerCase()}`}>
            {incident.severity}
          </span>
          <span className={`text-xs px-2 py-1 rounded font-medium ${STATUS_COLORS[incident.status]}`}>
            {incident.status.replace("_", " ")}
          </span>
        </div>
      </div>

      <div className="bg-white border rounded-xl p-5 mb-4 space-y-3">
        <div className="grid grid-cols-2 gap-4 text-sm">
          <Info label="Type" value={incident.type} />
          <Info label="Severity" value={incident.severity} />
          <Info label="Vehicle" value={incident.vehicle_id ? `#${incident.vehicle_id}` : "N/A"} />
          <Info label="Assigned to" value={incident.assignee?.full_name ?? "Unassigned"} />
        </div>
        <div className="border-t pt-3">
          <p className="text-xs font-medium text-gray-500 mb-1">Description</p>
          <p className="text-sm text-gray-800">{incident.description}</p>
        </div>
      </div>

      {/* Actions */}
      {canManage && (
        <div className="bg-white border rounded-xl p-5 mb-4">
          <h3 className="font-medium text-gray-800 mb-3">Actions</h3>
          <div className="space-y-3">
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Add a note (required for status changes)"
              rows={2}
              className="input resize-none"
            />
            <div className="flex flex-wrap gap-2">
              {nextStatuses.map((s) => (
                <button
                  key={s}
                  disabled={!note.trim() || statusMutation.isPending}
                  onClick={() => statusMutation.mutate({ newStatus: s, note })}
                  className="btn-primary text-xs py-1.5 px-3 disabled:opacity-50"
                >
                  Move to: {s.replace("_", " ")}
                </button>
              ))}
              <button onClick={() => setShowAssign(!showAssign)}
                className="btn-secondary text-xs py-1.5 px-3 border">
                Assign
              </button>
            </div>
            {showAssign && (
              <div className="flex gap-2 items-center">
                <select value={assignTo} onChange={(e) => setAssignTo(Number(e.target.value))}
                  className="input flex-1">
                  <option value="">Select person</option>
                  {managers?.map((m) => <option key={m.id} value={m.id}>{m.full_name}</option>)}
                </select>
                <button disabled={!assignTo || assignMutation.isPending}
                  onClick={() => assignMutation.mutate(assignTo as number)}
                  className="btn-primary text-xs py-2">
                  Assign
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Timeline */}
      <div className="bg-white border rounded-xl p-5">
        <h3 className="font-medium text-gray-800 mb-4">Timeline</h3>
        <div className="space-y-4">
          {incident.events.map((ev) => (
            <div key={ev.id} className="flex gap-3">
              <div className="flex flex-col items-center">
                <div className="w-2 h-2 rounded-full bg-blue-500 mt-1.5 shrink-0" />
                <div className="flex-1 w-0.5 bg-gray-200 mt-1" />
              </div>
              <div className="pb-4">
                <p className="text-xs text-gray-400">
                  {format(new Date(ev.ts), "d MMM HH:mm")} — {ev.actor?.full_name ?? `User #${ev.actor_id}`}
                  {ev.from_status && ev.to_status && ev.from_status !== ev.to_status && (
                    <span className="ml-1 font-medium text-gray-600">
                      · {ev.from_status} → {ev.to_status}
                    </span>
                  )}
                </p>
                <p className="text-sm text-gray-700 mt-0.5">{ev.note}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs text-gray-500">{label}</p>
      <p className="text-sm font-medium text-gray-800 capitalize">{value}</p>
    </div>
  );
}
