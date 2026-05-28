import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import Layout from "./components/Layout";
import ProtectedRoute from "./components/ProtectedRoute";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import LiveMap from "./pages/avls/LiveMap";
import HistoryMap from "./pages/avls/HistoryMap";
import RoutesList from "./pages/scheduling/RoutesList";
import RouteForm from "./pages/scheduling/RouteForm";
import Roster from "./pages/scheduling/Roster";
import IncidentList from "./pages/incidents/IncidentList";
import IncidentDetail from "./pages/incidents/IncidentDetail";
import RaiseIncident from "./pages/incidents/RaiseIncident";
import NoticeList from "./pages/notices/NoticeList";
import NoticeDetail from "./pages/notices/NoticeDetail";
import CreateNotice from "./pages/notices/CreateNotice";
import DriverHome from "./pages/driver/DriverHome";

const qc = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 10_000 } },
});

export default function App() {
  return (
    <QueryClientProvider client={qc}>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />

          {/* Driver mobile view */}
          <Route
            path="/driver/*"
            element={
              <ProtectedRoute roles={["driver", "conductor"]}>
                <DriverHome />
              </ProtectedRoute>
            }
          />

          {/* Desktop admin/control views */}
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Dashboard />} />
            <Route path="avls/live" element={<LiveMap />} />
            <Route path="avls/history" element={<HistoryMap />} />
            <Route path="scheduling/routes" element={<RoutesList />} />
            <Route path="scheduling/routes/new" element={<RouteForm />} />
            <Route path="scheduling/routes/:id/edit" element={<RouteForm />} />
            <Route path="scheduling/roster" element={<Roster />} />
            <Route path="incidents" element={<IncidentList />} />
            <Route path="incidents/new" element={<RaiseIncident />} />
            <Route path="incidents/:id" element={<IncidentDetail />} />
            <Route path="notices" element={<NoticeList />} />
            <Route path="notices/new" element={<CreateNotice />} />
            <Route path="notices/:id" element={<NoticeDetail />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
