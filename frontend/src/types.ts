export type Role = "admin" | "depot_manager" | "control_operator" | "driver" | "conductor";

export interface User {
  id: number;
  username: string;
  full_name: string;
  role: Role;
  depot_id: number | null;
  phone: string | null;
  is_active: boolean;
}

export interface Depot {
  id: number;
  code: string;
  name: string;
  lat: number;
  lng: number;
}

export interface Vehicle {
  id: number;
  reg_no: string;
  depot_id: number;
  status: string;
  depot?: Depot;
}

export interface Stop {
  id: number;
  name: string;
  lat: number;
  lng: number;
}

export interface RouteStop {
  id: number;
  stop_id: number;
  sequence: number;
  planned_offset_min: number;
  stop: Stop;
}

export interface Route {
  id: number;
  code: string;
  name: string;
  depot_id: number;
  stops: RouteStop[];
}

export interface Duty {
  id: number;
  date: string;
  vehicle_id: number;
  driver_id: number;
  conductor_id: number | null;
  route_id: number;
  start_time: string;
  end_time: string;
  status: "draft" | "published" | "acknowledged" | "completed";
  ack_at: string | null;
  depot_id: number;
  vehicle?: Vehicle;
  route?: Route;
  driver?: User;
  conductor?: User;
}

export interface GpsPing {
  id: number;
  vehicle_id: number;
  ts: string;
  lat: number;
  lng: number;
  speed_kmh: number;
  ignition_on: boolean;
}

export interface LiveVehicle {
  vehicle_id: number;
  reg_no: string;
  depot_id: number;
  depot_name: string;
  lat: number;
  lng: number;
  speed_kmh: number;
  ts: string;
  driver_name: string | null;
  route_name: string | null;
  status: string;
}

export type IncidentType = "breakdown" | "accident" | "complaint" | "panic" | "other";
export type Severity = "P1" | "P2" | "P3";
export type IncidentStatus = "open" | "acknowledged" | "in_progress" | "resolved" | "closed";

export interface IncidentEvent {
  id: number;
  incident_id: number;
  ts: string;
  actor_id: number;
  from_status: string | null;
  to_status: string | null;
  note: string;
  actor?: User;
}

export interface Incident {
  id: number;
  type: IncidentType;
  severity: Severity;
  status: IncidentStatus;
  raised_by: number;
  assigned_to: number | null;
  vehicle_id: number | null;
  depot_id: number;
  description: string;
  created_at: string;
  resolved_at: string | null;
  raiser?: User;
  assignee?: User;
  events: IncidentEvent[];
}

export interface Notice {
  id: number;
  title: string;
  body: string;
  audience_json: Record<string, unknown>;
  publish_at: string;
  created_by: number;
  created_at: string;
  is_read?: boolean;
}

export interface NoticeRead {
  user_id: number;
  read_at: string;
  user?: User;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  user: User;
}
