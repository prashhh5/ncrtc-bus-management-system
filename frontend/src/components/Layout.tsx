import { Outlet, NavLink, useNavigate } from "react-router-dom";
import { useAuthStore } from "../store/authStore";
import type { Role } from "../types";

const NAV_ITEMS = [
  { label: "Dashboard",  path: "/",                    roles: ["admin","depot_manager","control_operator"] },
  { label: "Live Map",   path: "/avls/live",           roles: ["admin","depot_manager","control_operator"] },
  { label: "History",    path: "/avls/history",        roles: ["admin","depot_manager","control_operator"] },
  { label: "Routes",     path: "/scheduling/routes",   roles: ["admin","depot_manager"] },
  { label: "Roster",     path: "/scheduling/roster",   roles: ["admin","depot_manager"] },
  { label: "Incidents",  path: "/incidents",           roles: ["admin","depot_manager","control_operator"] },
  { label: "Notices",    path: "/notices",             roles: ["admin","depot_manager","control_operator"] },
];

export default function Layout() {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();

  const visible = NAV_ITEMS.filter((item) =>
    user ? item.roles.includes(user.role) : false
  );

  function handleLogout() {
    logout();
    navigate("/login");
  }

  return (
    <div className="flex h-screen overflow-hidden">
      {/* Sidebar */}
      <aside className="w-56 bg-brand-900 text-white flex flex-col shrink-0">
        <div className="px-4 py-5 border-b border-blue-800">
          <p className="text-xs font-semibold uppercase tracking-widest text-blue-300">NCRTC</p>
          <p className="text-sm font-bold mt-0.5">Bus Management</p>
        </div>

        <nav className="flex-1 px-2 py-4 space-y-0.5 overflow-y-auto">
          {visible.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === "/"}
              className={({ isActive }) =>
                `block px-3 py-2 rounded text-sm transition-colors ${
                  isActive
                    ? "bg-blue-600 text-white font-medium"
                    : "text-blue-100 hover:bg-blue-800"
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="px-4 py-4 border-t border-blue-800">
          <p className="text-xs text-blue-300 truncate">{user?.full_name}</p>
          <p className="text-xs text-blue-400 capitalize mb-2">{user?.role?.replace("_", " ")}</p>
          <button
            onClick={handleLogout}
            className="text-xs text-blue-300 hover:text-white transition-colors"
          >
            Sign out
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 overflow-y-auto bg-gray-50">
        <Outlet />
      </main>
    </div>
  );
}
