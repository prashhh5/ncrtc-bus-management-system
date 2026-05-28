import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { getRoutes, deleteRoute, getDepots } from "../../api";
import { useAuthStore } from "../../store/authStore";
import { useState } from "react";

export default function RoutesList() {
  const user = useAuthStore((s) => s.user);
  const qc = useQueryClient();
  const [depotFilter, setDepotFilter] = useState<number | "">("");

  const { data: depots } = useQuery({ queryKey: ["depots"], queryFn: getDepots });
  const { data: routes, isLoading } = useQuery({
    queryKey: ["routes", depotFilter],
    queryFn: () => getRoutes(depotFilter || undefined),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteRoute,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["routes"] }),
  });

  const canEdit = user?.role === "admin" || user?.role === "depot_manager";

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-bold text-gray-900">Routes</h1>
        {canEdit && (
          <Link to="/scheduling/routes/new"
            className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700">
            + New Route
          </Link>
        )}
      </div>

      <div className="mb-4 flex items-center gap-3">
        <select
          value={depotFilter}
          onChange={(e) => setDepotFilter(e.target.value ? Number(e.target.value) : "")}
          className="border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">All depots</option>
          {depots?.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
      </div>

      <div className="bg-white border rounded-xl overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center text-gray-400">Loading...</div>
        ) : routes?.length === 0 ? (
          <div className="p-8 text-center text-gray-400">No routes found</div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b">
              <tr>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Code</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Name</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Stops</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Depot</th>
                {canEdit && <th className="px-4 py-3"></th>}
              </tr>
            </thead>
            <tbody className="divide-y">
              {routes?.map((r) => (
                <tr key={r.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-mono text-blue-700 font-medium">{r.code}</td>
                  <td className="px-4 py-3 text-gray-800">{r.name}</td>
                  <td className="px-4 py-3 text-gray-500">{r.stops.length} stops</td>
                  <td className="px-4 py-3 text-gray-500">
                    {depots?.find((d) => d.id === r.depot_id)?.name ?? `Depot #${r.depot_id}`}
                  </td>
                  {canEdit && (
                    <td className="px-4 py-3 text-right space-x-3">
                      <Link to={`/scheduling/routes/${r.id}/edit`}
                        className="text-blue-600 hover:underline text-xs">Edit</Link>
                      <button
                        onClick={() => {
                          if (confirm(`Delete route ${r.code}?`)) deleteMutation.mutate(r.id);
                        }}
                        className="text-red-500 hover:underline text-xs"
                      >Delete</button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
