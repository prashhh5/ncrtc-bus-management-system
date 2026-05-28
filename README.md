# NCRTC Bus Management System

Capstone project for B.Tech (Geoinformatics), NSUT Delhi.

A working fleet management system for NCRTC's feeder bus network. Four modules: live vehicle tracking (AVLS), crew scheduling, incident management, and notice distribution. Runs on seeded demo data with a tick script that animates the live map.

---

## Stack

| Layer | Tech |
|-------|------|
| Backend | Python, FastAPI, SQLAlchemy, Alembic |
| Database | PostgreSQL + PostGIS |
| Frontend | React, TypeScript, Vite, Tailwind, Leaflet |
| Auth | JWT + bcrypt |
| Infra | Docker, Docker Compose |
| CI | GitHub Actions |

---

## Quick start

Requirements: Docker, Docker Compose.

```bash
git clone https://github.com/your-username/ncrtc-bms.git
cd ncrtc-bms
docker compose up --build
```

That's it. On first run:
- Postgres starts and becomes healthy
- Backend runs Alembic migrations
- Seed script inserts demo data (idempotent, safe to restart)
- Tick script starts animating vehicle positions
- Frontend builds and serves on port 3000

**Frontend:** http://localhost:3000  
**API docs:** http://localhost:8000/docs

---

## Demo credentials

| Username | Password | Role |
|----------|----------|------|
| admin1 | password123 | Admin |
| manager1 | password123 | Depot manager (Noida Sec 37) |
| operator1 | password123 | Control operator |
| driver1 | password123 | Driver (mobile view) |
| conductor1 | password123 | Conductor |

**Note:** These are demo-only credentials. Passwords are bcrypt-hashed in the DB.

---

## Demo flow

1. `docker compose up` on a clean machine
2. Login as **admin1** → see dashboard → create a route
3. Login as **manager1** → open Roster → see this week's duties → click "Publish drafts"
4. Open a phone-sized browser window → login as **driver1** → see today's duty → tap Acknowledge → open a notice → tap PANIC
5. Login as **operator1** → open Live Map (vehicles moving) → click a marker → open Incidents → see the P1 panic → assign it
6. Open History → pick any vehicle + yesterday's date → see the trip polyline
7. Hit http://localhost:8000/docs → browse the auto-generated API docs

---

## Modules

**AVLS** (Automatic Vehicle Location System)  
Live map of all buses with 5-second polling. Click a marker to see the vehicle's last 30 minutes as a polyline. History page lets you pick any vehicle + date and draws the full trip path.

**Scheduling**  
Route CRUD with ordered stops and planned timings. Weekly roster grid (drivers as rows, days as columns). Depot manager assigns driver + vehicle + route, then publishes. Driver acknowledges from the mobile view.

**IMS** (Incident Management System)  
Anyone can raise an incident. Drivers have a one-tap panic button that auto-creates a P1. Incidents go through Open → Acknowledged → In Progress → Resolved → Closed. Each transition requires a note, forming an audit trail. Managers can assign incidents to themselves or colleagues.

**CMS** (Content Management System)  
Admin publishes notices with audience targeting (all users / by role / by depot). Drivers see unread notices on the mobile home screen. Read receipts tracked per user. Admin can see who has and hasn't read a notice.

---

## Project structure

```
ncrtc-bms/
├── backend/
│   ├── app/
│   │   ├── core/       # JWT, bcrypt, dependency injection
│   │   ├── routers/    # One file per module
│   │   ├── seed/       # seed.py - demo data
│   │   ├── models.py   # All SQLAlchemy models
│   │   ├── schemas.py  # All Pydantic schemas
│   │   └── main.py     # FastAPI app, router registration
│   └── alembic/        # DB migrations
├── frontend/
│   └── src/
│       ├── api/        # axios client + API functions
│       ├── pages/      # avls, scheduling, incidents, notices, driver
│       ├── store/      # Zustand auth store
│       └── components/ # Layout, ProtectedRoute
├── tick/               # GPS tick script (5s interval)
└── tests/              # pytest tests
```

---

## Local dev (without Docker)

```bash
# Backend
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env  # edit DATABASE_URL
alembic upgrade head
python -m app.seed.seed
uvicorn app.main:app --reload

# Frontend (new terminal)
cd frontend
npm install
npm run dev
# Runs on localhost:5173, proxies /api to backend

# Tick script (new terminal)
cd backend
python tick/tick.py
```

---

## Running tests

```bash
cd backend
pip install pytest
pytest ../tests/ -v
```

Tests use SQLite in-memory (no Postgres needed). Covers auth, depot CRUD, incident workflow, panic button, notice creation and read receipts.

---

## Seed data

The seed script creates:
- 5 depots across NCR (Noida Sec 37, Anand Vihar, Ghaziabad, Kaushambi, Vaishali)
- 50 vehicles spread across depots
- ~80 users (admins, managers, operators, drivers, conductors)
- 6 routes with real NCR stop coordinates
- 3 days of duties (yesterday = completed, today = published, tomorrow = draft)
- GPS history for 10 vehicles for yesterday's trip
- 3 incidents in different states
- 3 notices with different audiences

Run it manually if needed: `python -m app.seed.seed` (idempotent).

---

## Architecture

See [ARCHITECTURE.md](./ARCHITECTURE.md) for the system diagram and module breakdown.

---

## Known limitations

- GPS movement is simulated via a tick script, not real hardware
- The tick script uses in-memory position state, so vehicles restart their routes on restart
- No WebSocket - live updates use 5-second polling (sufficient for demo at this scale)
- Photo uploads in IMS are not implemented
- No email/SMS notifications
- No bilingual (Hindi/English) support
- PostGIS is available but geofence breach detection is not implemented (stretch feature)
- The frontend is not a true PWA (no service worker, no offline support)

---

## Screenshots

*(Add screenshots after running the demo)*

- `docs/screenshots/live-map.png`
- `docs/screenshots/roster.png`
- `docs/screenshots/driver-mobile.png`
- `docs/screenshots/incident-detail.png`
