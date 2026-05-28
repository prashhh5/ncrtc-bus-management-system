import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { getIncidents, getDuties, getNotices, getLiveVehicles } from "../api";
import { useAuthStore } from "../store/authStore";
import { format } from "date-fns";

function StatCard({ label, value, to, color }: { label: string; value: number | string; to: string; color: string }) {
  return (
    <Link to={to} className={`block bg-white rounded-xl border p-5 hover:shadow-md transition-shadow`}>
      <p className="text-sm text-gray-500">{label}</p>
      <p className={`text-3xl font-bold mt-1 ${color}`}>{value}</p>
    </Link>
  );
}

export default function Dashboard() {
  const user = useAuthStore((s) => s.user);
  const today = format(new Date(), "yyyy-MM-dd");

  const { data: liveVehicles } = useQuery({
    queryKey: ["live"],
    queryFn: () => getLiveVehicles(),
    refetchInterval: 10_000,
  });

  const { data: incidents } = useQuery({
    queryKey: ["incidents-open"],
    queryFn: () => getIncidents({ status: "open" }),
  });

  const { data: duties } = useQuery({
    queryKey: ["duties-today"],
    queryFn: () => getDuties({ date_from: today, date_to: today }),
  });

  const { data: notices } = useQuery({
    queryKey: ["notices-unread"],
    queryFn: () => getNotices(true),
  });

  const activeVehicles = liveVehicles?.length ?? 0;
  const openIncidents = incidents?.length ?? 0;
  const todayDuties = duties?.length ?? 0;
  const unreadNotices = notices?.length ?? 0;

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-sm text-gray-500 mt-0.5">
          Welcome back, {user?.full_name} — {format(new Date(), "EEEE, d MMMM yyyy")}
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatCard label="Active vehicles" value={activeVehicles} to="/avls/live" color="text-blue-600" />
        <StatCard label="Open incidents" value={openIncidents} to="/incidents" color={openIncidents > 0 ? "text-red-600" : "text-gray-800"} />
        <StatCard label="Duties today" value={todayDuties} to="/scheduling/roster" color="text-green-600" />
        <StatCard label="Unread notices" value={unreadNotices} to="/notices" color={unreadNotices > 0 ? "text-amber-600" : "text-gray-800"} />
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Recent incidents */}
        <div className="bg-white rounded-xl border p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-gray-800">Recent Incidents</h2>
            <Link to="/incidents" className="text-xs text-blue-600 hover:underline">View all</Link>
          </div>
          {incidents && incidents.length > 0 ? (
            <div className="space-y-2">
              {incidents.slice(0, 5).map((inc) => (
                <Link key={inc.id} to={`/incidents/${inc.id}`}
                  className="flex items-center justify-between text-sm py-2 border-b last:border-0 hover:bg-gray-50 -mx-1 px-1 rounded">
                  <span className="flex-1 truncate text-gray-700">{inc.description.slice(0, 60)}...</span>
                  <span className={`ml-2 shrink-0 text-xs font-bold px-2 py-0.5 rounded ${
                    inc.severity === "P1" ? "bg-red-100 text-red-700" :
                    inc.severity === "P2" ? "bg-amber-100 text-amber-700" :
                    "bg-gray-100 text-gray-600"
                  }`}>{inc.severity}</span>
                </Link>
              ))}
            </div>
          ) : (
            <p className="text-sm text-gray-400">No open incidents</p>
          )}
        </div>

        {/* Today's duties summary */}
        <div className="bg-white rounded-xl border p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-gray-800">Today's Duties</h2>
            <Link to="/scheduling/roster" className="text-xs text-blue-600 hover:underline">View roster</Link>
          </div>
          {duties && duties.length > 0 ? (
            <div className="space-y-2">
              {duties.slice(0, 5).map((d) => (
                <div key={d.id} className="flex items-center justify-between text-sm py-2 border-b last:border-0">
                  <span className="text-gray-700">{d.driver?.full_name ?? `Driver #${d.driver_id}`}</span>
                  <span className="text-gray-500 text-xs">{d.route?.code ?? `Route #${d.route_id}`}</span>
                  <span className={`text-xs px-2 py-0.5 rounded font-medium ${
                    d.status === "acknowledged" ? "bg-green-100 text-green-700" :
                    d.status === "published"    ? "bg-blue-100 text-blue-700" :
                    d.status === "completed"    ? "bg-gray-100 text-gray-600" :
                    "bg-yellow-100 text-yellow-700"
                  }`}>{d.status}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-gray-400">No duties scheduled today</p>
          )}
        </div>
      </div>
    </div>
  );
}
