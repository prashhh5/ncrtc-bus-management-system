import { apiClient } from "./client";
import type {
  TokenResponse, User, Depot, Vehicle, Stop, Route,
  Duty, LiveVehicle, GpsPing, Incident, Notice, NoticeRead
} from "../types";

// ─── Auth ────────────────────────────────────────────────────────────────────
export const login = (username: string, password: string) =>
  apiClient.post<TokenResponse>("/auth/login", { username, password }).then((r) => r.data);

export const getMe = () =>
  apiClient.get<User>("/auth/me").then((r) => r.data);

// ─── Depots ──────────────────────────────────────────────────────────────────
export const getDepots = () =>
  apiClient.get<Depot[]>("/depots").then((r) => r.data);

// ─── Vehicles ────────────────────────────────────────────────────────────────
export const getVehicles = (depotId?: number) =>
  apiClient.get<Vehicle[]>("/vehicles", { params: depotId ? { depot_id: depotId } : {} }).then((r) => r.data);

// ─── Users ───────────────────────────────────────────────────────────────────
export const getUsers = (params?: { role?: string; depot_id?: number }) =>
  apiClient.get<User[]>("/users", { params }).then((r) => r.data);

export const createUser = (data: object) =>
  apiClient.post<User>("/users", data).then((r) => r.data);

// ─── Stops ───────────────────────────────────────────────────────────────────
export const getStops = () =>
  apiClient.get<Stop[]>("/stops").then((r) => r.data);

export const createStop = (data: { name: string; lat: number; lng: number }) =>
  apiClient.post<Stop>("/stops", data).then((r) => r.data);

// ─── Routes ──────────────────────────────────────────────────────────────────
export const getRoutes = (depotId?: number) =>
  apiClient.get<Route[]>("/routes", { params: depotId ? { depot_id: depotId } : {} }).then((r) => r.data);

export const getRoute = (id: number) =>
  apiClient.get<Route>(`/routes/${id}`).then((r) => r.data);

export const createRoute = (data: object) =>
  apiClient.post<Route>("/routes", data).then((r) => r.data);

export const updateRoute = (id: number, data: object) =>
  apiClient.put<Route>(`/routes/${id}`, data).then((r) => r.data);

export const deleteRoute = (id: number) =>
  apiClient.delete(`/routes/${id}`).then((r) => r.data);

// ─── Duties ──────────────────────────────────────────────────────────────────
export const getDuties = (params?: {
  date_from?: string; date_to?: string;
  depot_id?: number; driver_id?: number; status?: string;
}) =>
  apiClient.get<Duty[]>("/duties", { params }).then((r) => r.data);

export const getDuty = (id: number) =>
  apiClient.get<Duty>(`/duties/${id}`).then((r) => r.data);

export const createDuty = (data: object) =>
  apiClient.post<Duty>("/duties", data).then((r) => r.data);

export const publishDuty = (id: number) =>
  apiClient.post<Duty>(`/duties/${id}/publish`).then((r) => r.data);

export const publishBatch = (ids: number[]) =>
  apiClient.post("/duties/publish-batch", ids).then((r) => r.data);

export const acknowledgeDuty = (id: number) =>
  apiClient.post<Duty>(`/duties/${id}/acknowledge`).then((r) => r.data);

// ─── GPS ─────────────────────────────────────────────────────────────────────
export const getLiveVehicles = (depotId?: number) =>
  apiClient.get<LiveVehicle[]>("/gps/live", { params: depotId ? { depot_id: depotId } : {} }).then((r) => r.data);

export const getVehicleHistory = (vehicleId: number, dateStr: string) =>
  apiClient.get<GpsPing[]>(`/gps/vehicles/${vehicleId}/history`, { params: { date_str: dateStr } }).then((r) => r.data);

export const getRecentPings = (vehicleId: number, minutes = 30) =>
  apiClient.get<GpsPing[]>(`/gps/vehicles/${vehicleId}/recent`, { params: { minutes } }).then((r) => r.data);

// ─── Incidents ───────────────────────────────────────────────────────────────
export const getIncidents = (params?: {
  status?: string; severity?: string; depot_id?: number; mine?: boolean;
}) =>
  apiClient.get<Incident[]>("/incidents", { params }).then((r) => r.data);

export const getIncident = (id: number) =>
  apiClient.get<Incident>(`/incidents/${id}`).then((r) => r.data);

export const createIncident = (data: object) =>
  apiClient.post<Incident>("/incidents", data).then((r) => r.data);

export const triggerPanic = (data: { vehicle_id: number; depot_id: number; lat?: number; lng?: number }) =>
  apiClient.post<Incident>("/incidents/panic", data).then((r) => r.data);

export const updateIncidentStatus = (id: number, new_status: string, note: string) =>
  apiClient.post<Incident>(`/incidents/${id}/status`, { new_status, note }).then((r) => r.data);

export const assignIncident = (id: number, user_id: number, note = "Incident assigned") =>
  apiClient.post<Incident>(`/incidents/${id}/assign`, { user_id, note }).then((r) => r.data);

// ─── Notices ─────────────────────────────────────────────────────────────────
export const getNotices = (unreadOnly = false) =>
  apiClient.get<Notice[]>("/notices", { params: unreadOnly ? { unread_only: true } : {} }).then((r) => r.data);

export const getNotice = (id: number) =>
  apiClient.get<Notice>(`/notices/${id}`).then((r) => r.data);

export const createNotice = (data: object) =>
  apiClient.post<Notice>("/notices", data).then((r) => r.data);

export const markNoticeRead = (id: number) =>
  apiClient.post(`/notices/${id}/read`).then((r) => r.data);

export const getNoticeReceipts = (id: number) =>
  apiClient.get<NoticeRead[]>(`/notices/${id}/receipts`).then((r) => r.data);
