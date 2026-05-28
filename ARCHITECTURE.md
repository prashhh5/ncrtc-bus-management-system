# Architecture — NCRTC Bus Management System

## System Diagram

```
                        Browser (admin / manager / operator)
                        Mobile browser (driver / conductor)
                               │
                               │ HTTPS / JSON (REST)
                               ▼
                    ┌──────────────────────┐
                    │      Backend         │
                    │   FastAPI (Python)   │
                    │                      │
                    │  /auth              │
                    │  /depots            │
                    │  /vehicles          │
                    │  /routes            │
                    │  /duties            │
                    │  /gps               │
                    │  /incidents         │
                    │  /notices           │
                    └──────────┬───────────┘
                               │ SQLAlchemy ORM
                               ▼
                    ┌──────────────────────┐
                    │     PostgreSQL        │
                    │     + PostGIS         │
                    │   (one database)      │
                    │   pre-seeded data     │
                    └──────────────────────┘
                               ▲
                    ┌──────────┘
                    │ SQL INSERT (every 5s)
                    │
          ┌─────────────────────┐
          │   Tick Script       │
          │   (Python process)  │
          │   Advances vehicles │
          │   along route paths │
          └─────────────────────┘
```

All four components run in Docker containers via `docker compose up`.

---

## Module Breakdown

### Auth and RBAC

JWT-based authentication. Passwords hashed with bcrypt. Five roles:

| Role | Access scope |
|------|-------------|
| admin | Everything |
| control_operator | Read all depots, manage incidents |
| depot_manager | Own depot's data only |
| driver | Own duties and notices |
| conductor | Own duties and notices |

Every API route uses FastAPI's dependency injection (`Depends(get_current_user)`) to attach the authenticated user to the request. Role checks happen in the router layer — simple `if user.role not in (...)` rather than a complex permissions framework. Works fine at this scale.

Depot scoping: queries for depot_manager, driver, and conductor roles are filtered by `user.depot_id` at the query level, not in application code. Admins and control operators see all depots.

---

### AVLS Module

**Live map:** The frontend polls `GET /gps/live` every 5 seconds using React Query's `refetchInterval`. The endpoint queries the latest GPS ping per active vehicle, joins it with the duty and route for that vehicle, and returns a flat list. With 50 vehicles this is fast enough — typically under 50ms.

**GPS simulation:** A separate tick script runs in its own Docker container. Every 5 seconds it:
1. Queries today's published/acknowledged duties
2. For each vehicle, advances a step counter and computes the next interpolated position along the route's GPS path
3. Inserts a new `gps_pings` row

The step counter is in-memory, so vehicles restart their route on tick restart. This is acceptable for a demo.

**History:** `GET /gps/vehicles/{id}/history?date_str=YYYY-MM-DD` returns all pings for a vehicle on a given date, ordered by timestamp. The frontend draws a Leaflet polyline through those points.

**What this would look like in production:**
In a real deployment, GPS devices on buses transmit NMEA sentences over TCP to an ingest service. That service validates and parses each message and puts it on a message queue (Kafka or RabbitMQ). A worker consumes from the queue, deduplicates, and writes to the database. A separate real-time layer (WebSocket or SSE) pushes updates to connected clients. The database table would be partitioned by month to handle billions of rows. None of that is needed here.

---

### Scheduling Module

Three concepts: Route → Duty → Acknowledgement.

A **Route** is an ordered list of stops with planned arrival offsets. Routes belong to a depot.

A **Duty** links a driver, vehicle, and route to a specific date. Duties start as `draft`. The depot manager publishes them (batch or one at a time), which flips status to `published`. The driver sees published duties on their mobile screen and taps Acknowledge, which records the timestamp and flips status to `acknowledged`.

The roster grid in the UI is just a client-side pivot: the frontend fetches all duties for a week, then renders them in a `drivers × days` table.

---

### IMS Module

Incidents follow a strict state machine:

```
open → acknowledged → in_progress → resolved → closed
```

Every status transition requires a note and inserts a row in `incident_events`. This gives a full audit trail visible as a timeline on the incident detail page.

The panic button (`POST /incidents/panic`) is a special endpoint that creates a P1 incident without requiring the driver to fill in a form. It sets type = "panic", severity = "P1", and attaches the driver's current vehicle and depot automatically.

Assignments are stored on the incident record (not a separate join table) since an incident has at most one assignee at a time.

---

### CMS Module

Notices have an `audience_json` field that controls visibility:

```json
{"type": "all"}
{"type": "role", "role": "driver"}
{"type": "depot", "depot_id": 3}
```

The filtering happens in Python at read time — we iterate through published notices and check each one against the requesting user's role and depot. With dozens of notices this is fine. At scale, you'd denormalize this into a separate `notice_recipients` table generated at publish time.

Read receipts are tracked in a `notice_reads` table (composite primary key: notice_id, user_id). The driver app marks a notice read when the user taps on it. Admin can see receipts via `GET /notices/{id}/receipts`.

---

## Database Schema

12 tables:

```
depots         → depots (code, name, lat, lng, polygon_json)
vehicles       → belongs to depot
users          → belongs to depot (nullable for admin/operator)
stops          → standalone, referenced by route_stops
routes         → belongs to depot
route_stops    → join table: route ↔ stop + sequence + planned_offset
duties         → driver + vehicle + route + date + status
gps_pings      → vehicle_id + ts + lat + lng + speed
incidents      → type + severity + status + raised_by + assigned_to
incident_events → audit trail for incident transitions
notices        → title + body + audience_json + publish_at
notice_reads   → notice_id + user_id + read_at
```

Key indexes:
- `gps_pings(vehicle_id, ts)` — for latest-ping and history queries
- `duties(date, depot_id)` — for roster view
- `incidents(status, depot_id)` — for incident list with filters

---

## Why polling instead of WebSockets

Polling was chosen because:
1. It's about 10 lines of code (`refetchInterval: 5000` in React Query)
2. It works perfectly for 50 vehicles at 5-second intervals — that's 10 requests/second across all clients, well within what FastAPI + Postgres handles without any tuning
3. No persistent connection management, no reconnect logic, no heartbeat
4. Easy to debug — every update is a standard HTTP request visible in DevTools

WebSocket would reduce latency from ~5s to ~0s and eliminate unnecessary requests when vehicles haven't moved. Worth adding for production or for the stretch credit, but not for the core demo.

---

## Why one backend app

The PRD explicitly says to avoid microservices for this project. Splitting into separate services (ingest, scheduling, IMS, CMS) would add:
- Service discovery
- Network calls between services
- Multiple deployment units to manage
- Cross-service transactions becoming distributed transactions

None of that complexity is justified at this scale. One FastAPI app with four logical modules (routers) is correct and easy to explain.

---

## Tech choices

**FastAPI over Express:** Auto-generated OpenAPI docs at `/docs` out of the box. Type hints via Pydantic catch a lot of bugs at development time. Python is also what the geoinformatics curriculum uses.

**SQLAlchemy + Alembic:** ORM prevents string-concatenated SQL (which is also how injection attacks happen). Alembic migrations version the schema — you can see the entire history of schema changes in one place.

**Zustand over Redux:** Zustand is about 100 lines of code vs Redux Toolkit's 500+ for the same auth state. `persist` middleware handles localStorage. No boilerplate.

**React Query:** Handles caching, background refetch, loading/error states, and `refetchInterval` for polling. Cuts out about 60% of the state management code that would otherwise live in useEffect hooks.

**Leaflet over MapboxGL / Google Maps:** Free, open-source, no API key needed for OpenStreetMap tiles. Simpler API. Works well for 50 markers.

---

## Known limitations

1. GPS is simulated — position state is in-memory in the tick script
2. No real-time push — polling at 5s intervals means up to 5s latency on the live map
3. Photo uploads not implemented (IMS stretch feature)
4. No SMS/email notifications for P1 incidents
5. Geofence breach detection not implemented (PostGIS is available)
6. SLA timers not implemented
7. No offline support for the driver PWA
8. `gps_pings` will grow unboundedly — production would need a partition or TTL policy
9. CORS is currently set to allow all origins (`*`) — fine for demo, needs tightening for production

---

## What would change for production

| Area | Demo | Production |
|------|------|-----------|
| GPS ingest | Tick script writing to DB directly | TCP socket server → Kafka queue → ingest worker |
| Live updates | 5s HTTP polling | WebSocket or SSE |
| GPS storage | Single table, unbounded | Partitioned by month, with cold archival |
| Auth | JWT, 24-hour expiry | Refresh tokens, shorter access token TTL |
| CORS | Allow all origins | Explicit origin whitelist |
| Secrets | .env file | Secrets manager (Vault, AWS Secrets Manager) |
| Deployments | docker compose | Kubernetes or managed container service |
| Monitoring | None | Prometheus + Grafana, log aggregation |
| DB | Single Postgres instance | Read replicas for AVLS queries |
