import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { getIncidents } from "../../api";
import { format } from "date-fns";
import { useAuthStore } from "../../store/authStore";

const STATUS_COLORS: Record<string, string> = {
  open:         "bg-red-100 text-red-700",
  acknowledged: "bg-yellow-100 text-yellow-700",
  in_progress:  "bg-blue-100 text-blue-700",
  resolved:     "bg-green-100 text-green-700",
  closed:       "bg-gray-100 text-gray-500",
};

export default function IncidentList() {
  const user = useAuthStore((s) => s.user);
  const [statusFilter, setStatusFilter] = useState("");
  const [severityFilter, setSeverityFilter] = useState("");
  const [mineOnly, setMineOnly] = useState(false);

  const { data: incidents, isLoading } = useQuery({
    queryKey: ["incidents", statusFilter, severityFilter, mineOnly],
    queryFn: () => getIncidents({
      status: statusFilter || undefined,
      severity: severityFilter || undefined,
      mine: mineOnly || undefined,
    }),
    refetchInterval: 10_000,
  });

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-bold text-gray-900">Incidents</h1>
        <Link to="/incidents/new" className="btn-primary">+ Raise incident</Link>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 mb-4">
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}
          className="border rounded-lg px-3 py-1.5 text-sm focus:outline-none">
          <option value="">All statuses</option>
          <option value="open">Open</option>
          <option value="acknowledged">Acknowledged</option>
          <option value="in_progress">In progress</option>
          <option value="resolved">Resolved</option>
          <option value="closed">Closed</option>
        </select>

        <select value={severityFilter} onChange={(e) => setSeverityFilter(e.target.value)}
          className="border rounded-lg px-3 py-1.5 text-sm focus:outline-none">
          <option value="">All severities</option>
          <option value="P1">P1 - Critical</option>
          <option value="P2">P2 - Major</option>
          <option value="P3">P3 - Minor</option>
        </select>

        <label className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer">
          <input type="checkbox" checked={mineOnly} onChange={(e) => setMineOnly(e.target.checked)} />
          Mine only
        </label>
      </div>

      <div className="bg-white border rounded-xl overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center text-gray-400">Loading...</div>
        ) : incidents?.length === 0 ? (
          <div className="p-8 text-center text-gray-400">No incidents found</div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b">
              <tr>
                <th className="text-left px-4 py-3 font-medium text-gray-600">ID</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Type</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Severity</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Status</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Description</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Raised by</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Created</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {incidents?.map((inc) => (
                <tr key={inc.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <Link to={`/incidents/${inc.id}`} className="text-blue-600 hover:underline font-medium">
                      #{inc.id}
                    </Link>
                  </td>
                  <td className="px-4 py-3 capitalize text-gray-700">{inc.type}</td>
                  <td className="px-4 py-3">
                    <span className={`badge-${inc.severity.toLowerCase()}`}>{inc.severity}</span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`text-xs px-2 py-0.5 rounded font-medium ${STATUS_COLORS[inc.status] ?? ""}`}>
                      {inc.status.replace("_", " ")}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-600 max-w-xs truncate">{inc.description}</td>
                  <td className="px-4 py-3 text-gray-500">{inc.raiser?.full_name ?? `#${inc.raised_by}`}</td>
                  <td className="px-4 py-3 text-gray-400 whitespace-nowrap">
                    {format(new Date(inc.created_at), "d MMM HH:mm")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
