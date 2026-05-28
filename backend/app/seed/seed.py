"""
Seed script for NCRTC BMS demo.
Run: python -m app.seed.seed
Idempotent - checks for existing data before inserting.
"""
import sys
import os
import random
from datetime import datetime, date, timedelta

from sqlalchemy.orm import Session
from app.database import SessionLocal
from app.models import (
    Depot, Vehicle, User, Stop, Route, RouteStop,
    Duty, GpsPing, Incident, IncidentEvent, Notice, NoticeRead
)
from app.core.security import hash_password

# ─── Static data ─────────────────────────────────────────────────────────────

DEPOTS_DATA = [
    {"code": "NOI37", "name": "Noida Sector 37 Depot",  "lat": 28.5672, "lng": 77.3211},
    {"code": "AVHR",  "name": "Anand Vihar Depot",       "lat": 28.6467, "lng": 77.3159},
    {"code": "GZB",   "name": "Ghaziabad Depot",         "lat": 28.6692, "lng": 77.4538},
    {"code": "KSMB",  "name": "Kaushambi Depot",         "lat": 28.6411, "lng": 77.3383},
    {"code": "VAIS",  "name": "Vaishali Depot",           "lat": 28.6455, "lng": 77.3483},
]

STOPS_DATA = [
    {"name": "Noida Sector 37 Metro",    "lat": 28.5672, "lng": 77.3211},
    {"name": "Noida Sector 18 Metro",    "lat": 28.5706, "lng": 77.3272},
    {"name": "Noida Sector 16",          "lat": 28.5852, "lng": 77.3215},
    {"name": "Noida Sector 62",          "lat": 28.6073, "lng": 77.3674},
    {"name": "Anand Vihar ISBT",         "lat": 28.6467, "lng": 77.3159},
    {"name": "Kaushambi Metro",          "lat": 28.6411, "lng": 77.3383},
    {"name": "Vaishali Metro",           "lat": 28.6455, "lng": 77.3483},
    {"name": "Indirapuram Habitat",      "lat": 28.6355, "lng": 77.3707},
    {"name": "Ghaziabad Railway Station","lat": 28.6551, "lng": 77.4312},
    {"name": "Ghaziabad Bus Stand",      "lat": 28.6640, "lng": 77.4340},
    {"name": "Raj Nagar Extension",      "lat": 28.6785, "lng": 77.4364},
    {"name": "Dilshad Garden Metro",     "lat": 28.6748, "lng": 77.3139},
    {"name": "Sahibabad",                "lat": 28.6756, "lng": 77.3757},
    {"name": "Dasna Chowk",              "lat": 28.7101, "lng": 77.5284},
    {"name": "Modinagar Bus Terminal",   "lat": 28.8253, "lng": 77.5447},
]

ROUTES_DATA = [
    {
        "code": "NE-001", "name": "Noida Sec 37 – Anand Vihar", "depot_code": "NOI37",
        "stops": [
            ("Noida Sector 37 Metro", 0),
            ("Noida Sector 18 Metro", 8),
            ("Noida Sector 62", 18),
            ("Kaushambi Metro", 28),
            ("Anand Vihar ISBT", 38),
        ],
    },
    {
        "code": "NE-002", "name": "Anand Vihar – Ghaziabad", "depot_code": "AVHR",
        "stops": [
            ("Anand Vihar ISBT", 0),
            ("Dilshad Garden Metro", 12),
            ("Kaushambi Metro", 20),
            ("Vaishali Metro", 28),
            ("Indirapuram Habitat", 38),
            ("Ghaziabad Railway Station", 52),
        ],
    },
    {
        "code": "NE-003", "name": "Ghaziabad – Modinagar", "depot_code": "GZB",
        "stops": [
            ("Ghaziabad Bus Stand", 0),
            ("Raj Nagar Extension", 15),
            ("Sahibabad", 25),
            ("Dasna Chowk", 45),
            ("Modinagar Bus Terminal", 70),
        ],
    },
    {
        "code": "NH-001", "name": "Noida Sector Loop", "depot_code": "NOI37",
        "stops": [
            ("Noida Sector 37 Metro", 0),
            ("Noida Sector 16", 10),
            ("Noida Sector 18 Metro", 18),
            ("Noida Sector 37 Metro", 28),
        ],
    },
    {
        "code": "NH-002", "name": "Vaishali Express", "depot_code": "KSMB",
        "stops": [
            ("Anand Vihar ISBT", 0),
            ("Kaushambi Metro", 12),
            ("Vaishali Metro", 20),
            ("Sahibabad", 32),
        ],
    },
    {
        "code": "NH-003", "name": "Indirapuram Circular", "depot_code": "VAIS",
        "stops": [
            ("Vaishali Metro", 0),
            ("Indirapuram Habitat", 12),
            ("Kaushambi Metro", 22),
            ("Ghaziabad Railway Station", 38),
        ],
    },
]

# Approximate GPS paths per route code (used for history + tick)
ROUTE_PATHS = {
    "NE-001": [
        (28.5672, 77.3211), (28.5682, 77.3225), (28.5700, 77.3250),
        (28.5706, 77.3272), (28.5730, 77.3310), (28.5800, 77.3390),
        (28.5900, 77.3470), (28.6000, 77.3540), (28.6073, 77.3674),
        (28.6150, 77.3580), (28.6250, 77.3480), (28.6350, 77.3420),
        (28.6411, 77.3383), (28.6435, 77.3280), (28.6455, 77.3210),
        (28.6467, 77.3159),
    ],
    "NE-002": [
        (28.6467, 77.3159), (28.6550, 77.3148), (28.6650, 77.3145),
        (28.6748, 77.3139), (28.6700, 77.3200), (28.6650, 77.3270),
        (28.6600, 77.3320), (28.6411, 77.3383), (28.6420, 77.3440),
        (28.6455, 77.3483), (28.6430, 77.3570), (28.6390, 77.3640),
        (28.6355, 77.3707), (28.6400, 77.3800), (28.6450, 77.3950),
        (28.6480, 77.4100), (28.6500, 77.4200), (28.6551, 77.4312),
    ],
    "NE-003": [
        (28.6640, 77.4340), (28.6680, 77.4350), (28.6720, 77.4355),
        (28.6785, 77.4364), (28.6800, 77.4400), (28.6810, 77.4450),
        (28.6820, 77.4500), (28.6756, 77.3757), (28.6900, 77.4700),
        (28.7000, 77.4900), (28.7101, 77.5284), (28.7300, 77.5350),
        (28.7600, 77.5420), (28.8000, 77.5435), (28.8253, 77.5447),
    ],
    "NH-001": [
        (28.5672, 77.3211), (28.5700, 77.3205), (28.5750, 77.3205),
        (28.5800, 77.3210), (28.5852, 77.3215), (28.5820, 77.3240),
        (28.5780, 77.3260), (28.5706, 77.3272), (28.5680, 77.3245),
        (28.5672, 77.3211),
    ],
    "NH-002": [
        (28.6467, 77.3159), (28.6445, 77.3200), (28.6430, 77.3280),
        (28.6411, 77.3383), (28.6420, 77.3420), (28.6440, 77.3450),
        (28.6455, 77.3483), (28.6480, 77.3560), (28.6550, 77.3640),
        (28.6650, 77.3700), (28.6756, 77.3757),
    ],
    "NH-003": [
        (28.6455, 77.3483), (28.6410, 77.3560), (28.6370, 77.3630),
        (28.6355, 77.3707), (28.6370, 77.3580), (28.6390, 77.3500),
        (28.6411, 77.3383), (28.6480, 77.3800), (28.6510, 77.3900),
        (28.6551, 77.4312),
    ],
}

DEMO_USERS = [
    {"username": "admin1",     "password": "password123", "full_name": "Arjun Sharma",      "role": "admin",            "depot_code": None},
    {"username": "admin2",     "password": "password123", "full_name": "Priya Menon",        "role": "admin",            "depot_code": None},
    {"username": "manager1",   "password": "password123", "full_name": "Rajesh Kumar",       "role": "depot_manager",    "depot_code": "NOI37"},
    {"username": "manager2",   "password": "password123", "full_name": "Sunita Yadav",       "role": "depot_manager",    "depot_code": "AVHR"},
    {"username": "manager3",   "password": "password123", "full_name": "Vikram Singh",       "role": "depot_manager",    "depot_code": "GZB"},
    {"username": "operator1",  "password": "password123", "full_name": "Neha Gupta",         "role": "control_operator", "depot_code": None},
    {"username": "operator2",  "password": "password123", "full_name": "Amit Verma",         "role": "control_operator", "depot_code": None},
    {"username": "driver1",    "password": "password123", "full_name": "Suresh Pal",         "role": "driver",           "depot_code": "NOI37"},
    {"username": "driver2",    "password": "password123", "full_name": "Manoj Tiwari",       "role": "driver",           "depot_code": "NOI37"},
    {"username": "driver3",    "password": "password123", "full_name": "Ravi Sharma",        "role": "driver",           "depot_code": "AVHR"},
    {"username": "driver4",    "password": "password123", "full_name": "Deepak Nair",        "role": "driver",           "depot_code": "GZB"},
    {"username": "driver5",    "password": "password123", "full_name": "Sanjay Mishra",      "role": "driver",           "depot_code": "KSMB"},
    {"username": "conductor1", "password": "password123", "full_name": "Pooja Rawat",        "role": "conductor",        "depot_code": "NOI37"},
    {"username": "conductor2", "password": "password123", "full_name": "Rohit Bhatt",        "role": "conductor",        "depot_code": "AVHR"},
]

# Extra drivers/conductors seeded with faker-style names
EXTRA_DRIVERS = [
    {"prefix": "drv", "depot_code": "NOI37", "count": 10},
    {"prefix": "drv", "depot_code": "AVHR",  "count": 8},
    {"prefix": "drv", "depot_code": "GZB",   "count": 8},
    {"prefix": "drv", "depot_code": "KSMB",  "count": 7},
    {"prefix": "drv", "depot_code": "VAIS",  "count": 7},
]

FIRST_NAMES = ["Ankit", "Pradeep", "Gaurav", "Hemant", "Kapil", "Nitin", "Satish",
               "Yogesh", "Vikas", "Umesh", "Rakesh", "Dinesh", "Girish", "Harish"]
LAST_NAMES  = ["Chauhan", "Maurya", "Dubey", "Pandey", "Tripathi", "Garg",
               "Saxena", "Srivastava", "Gupta", "Verma", "Singh", "Kumar"]

REG_PREFIXES = ["UP32", "UP14", "UP16", "DL01", "HR55"]


def random_name():
    return f"{random.choice(FIRST_NAMES)} {random.choice(LAST_NAMES)}"


def random_reg(idx: int, depot_idx: int):
    prefix = REG_PREFIXES[depot_idx % len(REG_PREFIXES)]
    return f"{prefix}BT{str(idx).zfill(4)}"


def interpolate_path(path, total_pings):
    """Expand a path of waypoints to total_pings by linear interpolation."""
    if len(path) < 2:
        return [path[0]] * total_pings

    segment_size = total_pings / (len(path) - 1)
    result = []
    for i in range(len(path) - 1):
        start = path[i]
        end = path[i + 1]
        n = int(segment_size)
        for j in range(n):
            t = j / n
            lat = start[0] + (end[0] - start[0]) * t
            lng = start[1] + (end[1] - start[1]) * t
            # tiny random jitter so it looks more natural
            lat += random.uniform(-0.0002, 0.0002)
            lng += random.uniform(-0.0002, 0.0002)
            result.append((lat, lng))
    result.append(path[-1])
    return result[:total_pings]


def seed(db: Session):
    # Idempotency check
    if db.query(User).filter(User.username == "admin1").first():
        print("Seed data already present, skipping.")
        return

    print("Seeding NCRTC BMS demo data...")

    # ── Depots ──────────────────────────────────────────────────────────────
    depots_map = {}
    for d in DEPOTS_DATA:
        depot = Depot(**d)
        db.add(depot)
        db.flush()
        depots_map[d["code"]] = depot
    print(f"  Created {len(depots_map)} depots")

    # ── Stops ───────────────────────────────────────────────────────────────
    stops_map = {}
    for s in STOPS_DATA:
        stop = Stop(**s)
        db.add(stop)
        db.flush()
        stops_map[s["name"]] = stop
    print(f"  Created {len(stops_map)} stops")

    # ── Routes ──────────────────────────────────────────────────────────────
    routes_map = {}
    for r in ROUTES_DATA:
        route = Route(
            code=r["code"],
            name=r["name"],
            depot_id=depots_map[r["depot_code"]].id,
        )
        db.add(route)
        db.flush()
        for seq, (stop_name, offset) in enumerate(r["stops"]):
            rs = RouteStop(
                route_id=route.id,
                stop_id=stops_map[stop_name].id,
                sequence=seq,
                planned_offset_min=offset,
            )
            db.add(rs)
        routes_map[r["code"]] = route
    print(f"  Created {len(routes_map)} routes")

    # ── Demo users ──────────────────────────────────────────────────────────
    users_map = {}
    for u in DEMO_USERS:
        user = User(
            username=u["username"],
            password_hash=hash_password(u["password"]),
            full_name=u["full_name"],
            role=u["role"],
            depot_id=depots_map[u["depot_code"]].id if u["depot_code"] else None,
            phone=f"9{random.randint(100000000, 999999999)}",
        )
        db.add(user)
        db.flush()
        users_map[u["username"]] = user

    # Extra drivers
    drv_counter = 20
    all_drivers_by_depot = {code: [] for code in depots_map}
    for spec in EXTRA_DRIVERS:
        depot = depots_map[spec["depot_code"]]
        for i in range(spec["count"]):
            drv_counter += 1
            uname = f"{spec['prefix']}{drv_counter}"
            user = User(
                username=uname,
                password_hash=hash_password("password123"),
                full_name=random_name(),
                role="driver",
                depot_id=depot.id,
                phone=f"9{random.randint(100000000, 999999999)}",
            )
            db.add(user)
            db.flush()
            users_map[uname] = user
            all_drivers_by_depot[spec["depot_code"]].append(user)

    # Add named drivers to their depot buckets too
    for uname, user in users_map.items():
        if user.role == "driver":
            for code, depot in depots_map.items():
                if user.depot_id == depot.id:
                    if user not in all_drivers_by_depot[code]:
                        all_drivers_by_depot[code].append(user)
    print(f"  Created {len(users_map)} users")

    # ── Vehicles ─────────────────────────────────────────────────────────────
    vehicles_by_depot = {code: [] for code in depots_map}
    v_counter = 0
    depot_vehicle_counts = {"NOI37": 12, "AVHR": 10, "GZB": 10, "KSMB": 9, "VAIS": 9}
    for depot_code, count in depot_vehicle_counts.items():
        depot = depots_map[depot_code]
        for j in range(count):
            v_counter += 1
            v = Vehicle(
                reg_no=random_reg(v_counter, list(depots_map.keys()).index(depot_code)),
                depot_id=depot.id,
                status="active",
            )
            db.add(v)
            db.flush()
            vehicles_by_depot[depot_code].append(v)
    print(f"  Created {v_counter} vehicles")

    # ── Duties for yesterday / today / tomorrow ───────────────────────────
    today = date.today()
    duty_dates = [today - timedelta(days=1), today, today + timedelta(days=1)]

    depot_route_map = {}
    for r in ROUTES_DATA:
        code = r["depot_code"]
        depot_route_map.setdefault(code, []).append(routes_map[r["code"]])

    all_duties = []
    for duty_date in duty_dates:
        for depot_code, depot in depots_map.items():
            vehicles = vehicles_by_depot[depot_code]
            drivers = all_drivers_by_depot[depot_code]
            d_routes = depot_route_map.get(depot_code, [])
            if not d_routes:
                continue

            pairs = list(zip(vehicles[:len(drivers)], drivers))
            for v, drv in pairs[:8]:
                route = random.choice(d_routes)
                hour = random.choice([6, 7, 8, 9, 10, 14, 15])
                start = f"{hour:02d}:00"
                end   = f"{hour+2:02d}:30"

                # Status: yesterday=completed, today=published (driver1 gets acknowledged), tomorrow=draft
                if duty_date < today:
                    status = "completed"
                elif duty_date == today:
                    if drv.username == "driver1":
                        status = "acknowledged"
                    else:
                        status = "published"
                else:
                    status = "draft"

                ack_at = None
                if status == "acknowledged":
                    ack_at = datetime.utcnow()

                duty = Duty(
                    date=duty_date,
                    vehicle_id=v.id,
                    driver_id=drv.id,
                    route_id=route.id,
                    start_time=start,
                    end_time=end,
                    status=status,
                    ack_at=ack_at,
                    depot_id=depot.id,
                )
                db.add(duty)
                db.flush()
                all_duties.append(duty)
    print(f"  Created {len(all_duties)} duties")

    # ── GPS history for yesterday ─────────────────────────────────────────
    yesterday = today - timedelta(days=1)
    yesterday_duties = [d for d in all_duties if d.date == yesterday]
    gps_count = 0

    for duty in yesterday_duties[:10]:
        route = db.query(Route).filter(Route.id == duty.route_id).first()
        if not route:
            continue
        path = ROUTE_PATHS.get(route.code)
        if not path:
            path = [(depots_map[list(depots_map.keys())[0]].lat, depots_map[list(depots_map.keys())[0]].lng)]

        trip_start_h = int(duty.start_time.split(":")[0])
        trip_start = datetime.combine(yesterday, datetime.min.time()).replace(hour=trip_start_h)
        total_pings = 80
        pings = interpolate_path(path, total_pings)
        interval_s = 90  # one ping every 90 seconds

        for i, (lat, lng) in enumerate(pings):
            ts = trip_start + timedelta(seconds=i * interval_s)
            speed = random.uniform(15.0, 45.0) if i > 0 else 0.0
            ping = GpsPing(
                vehicle_id=duty.vehicle_id,
                ts=ts,
                lat=lat,
                lng=lng,
                speed_kmh=round(speed, 1),
                ignition_on=True,
            )
            db.add(ping)
            gps_count += 1

    # Also put a single "current" ping for each active vehicle so the live map isn't empty
    for depot_code, vehicles in vehicles_by_depot.items():
        depot = depots_map[depot_code]
        for v in vehicles:
            # If they already have a ping from the loop above, skip
            existing = db.query(GpsPing).filter(GpsPing.vehicle_id == v.id).first()
            if existing:
                continue
            # Place them near the depot with small jitter
            lat = depot.lat + random.uniform(-0.01, 0.01)
            lng = depot.lng + random.uniform(-0.01, 0.01)
            ping = GpsPing(
                vehicle_id=v.id,
                ts=datetime.utcnow() - timedelta(minutes=random.randint(1, 10)),
                lat=lat,
                lng=lng,
                speed_kmh=0.0,
                ignition_on=False,
            )
            db.add(ping)
            gps_count += 1

    print(f"  Created {gps_count} GPS pings")

    # ── Incidents ────────────────────────────────────────────────────────────
    admin_user = users_map["admin1"]
    operator = users_map["operator1"]
    manager_noi = users_map["manager1"]
    driver_noi = users_map["driver1"]

    depot_noi = depots_map["NOI37"]
    depot_avhr = depots_map["AVHR"]

    sample_vehicle = vehicles_by_depot["NOI37"][0]

    # Incident 1: P1 open (for demo - control operator will see this)
    inc1 = Incident(
        type="breakdown",
        severity="P1",
        status="open",
        raised_by=driver_noi.id,
        vehicle_id=sample_vehicle.id,
        depot_id=depot_noi.id,
        description="Bus engine overheating on NH-58, near Sector 62 flyover. Passengers on board.",
        created_at=datetime.utcnow() - timedelta(minutes=15),
    )
    db.add(inc1)
    db.flush()
    db.add(IncidentEvent(incident_id=inc1.id, actor_id=driver_noi.id, from_status=None, to_status="open",
                         note="Incident raised by driver", ts=inc1.created_at))

    # Incident 2: P2 in_progress
    inc2 = Incident(
        type="accident",
        severity="P2",
        status="in_progress",
        raised_by=manager_noi.id,
        assigned_to=operator.id,
        vehicle_id=vehicles_by_depot["AVHR"][0].id,
        depot_id=depot_avhr.id,
        description="Minor collision with a two-wheeler near Anand Vihar ISBT. No serious injuries. Police notified.",
        created_at=datetime.utcnow() - timedelta(hours=3),
    )
    db.add(inc2)
    db.flush()
    db.add(IncidentEvent(incident_id=inc2.id, actor_id=manager_noi.id, from_status=None, to_status="open",
                         note="Incident raised", ts=inc2.created_at))
    db.add(IncidentEvent(incident_id=inc2.id, actor_id=operator.id, from_status="open", to_status="acknowledged",
                         note="Acknowledged - sending support team", ts=inc2.created_at + timedelta(minutes=10)))
    db.add(IncidentEvent(incident_id=inc2.id, actor_id=operator.id, from_status="acknowledged", to_status="in_progress",
                         note="Support team dispatched", ts=inc2.created_at + timedelta(minutes=25)))

    # Incident 3: P3 resolved
    inc3 = Incident(
        type="complaint",
        severity="P3",
        status="resolved",
        raised_by=manager_noi.id,
        assigned_to=manager_noi.id,
        depot_id=depot_noi.id,
        description="Passenger complaint - bus departed 20 minutes early without waiting at Sector 37 stop.",
        created_at=datetime.utcnow() - timedelta(days=1),
        resolved_at=datetime.utcnow() - timedelta(hours=18),
    )
    db.add(inc3)
    db.flush()
    db.add(IncidentEvent(incident_id=inc3.id, actor_id=manager_noi.id, from_status=None, to_status="open",
                         note="Complaint logged", ts=inc3.created_at))
    db.add(IncidentEvent(incident_id=inc3.id, actor_id=manager_noi.id, from_status="open", to_status="resolved",
                         note="Driver counselled. Reminded about departure protocol.",
                         ts=inc3.created_at + timedelta(hours=6)))

    print("  Created 3 incidents")

    # ── Notices ──────────────────────────────────────────────────────────────
    admin2 = users_map["admin2"]

    n1 = Notice(
        title="Schedule Change: Eid Holiday Operations",
        body=(
            "All depots will operate on holiday schedule on 31st March.\n\n"
            "Frequency will be reduced by 40%. Ensure buses are at the depot by 18:00.\n"
            "Refer to the updated roster posted in the duty management section."
        ),
        audience_json={"type": "all"},
        publish_at=datetime.utcnow() - timedelta(days=2),
        created_by=admin2.id,
        created_at=datetime.utcnow() - timedelta(days=2),
    )
    db.add(n1)
    db.flush()

    n2 = Notice(
        title="Safety Briefing: Monsoon Driving Guidelines",
        body=(
            "With the approaching monsoon season, all drivers must follow these guidelines:\n\n"
            "1. Reduce speed by 20% on wet roads\n"
            "2. Check tire pressure before every shift\n"
            "3. Report any waterlogging to the depot manager immediately\n"
            "4. Do not attempt to cross flooded underpasses\n\n"
            "Non-compliance will be treated as a safety violation."
        ),
        audience_json={"type": "role", "role": "driver"},
        publish_at=datetime.utcnow() - timedelta(hours=6),
        created_by=admin_user.id,
        created_at=datetime.utcnow() - timedelta(hours=6),
    )
    db.add(n2)
    db.flush()

    n3 = Notice(
        title="Noida Depot: Maintenance Window This Weekend",
        body=(
            "The Noida Sector 37 Depot workshop will undergo scheduled maintenance on Saturday.\n\n"
            "All vehicles must be returned to the depot by 20:00 on Friday.\n"
            "Contact depot manager Rajesh Kumar for any queries."
        ),
        audience_json={"type": "depot", "depot_id": depot_noi.id},
        publish_at=datetime.utcnow() - timedelta(hours=1),
        created_by=admin_user.id,
        created_at=datetime.utcnow() - timedelta(hours=1),
    )
    db.add(n3)
    db.flush()

    # Mark n1 as read by some drivers (not driver1, so demo shows unread)
    for driver in all_drivers_by_depot["AVHR"][:3]:
        db.add(NoticeRead(notice_id=n1.id, user_id=driver.id, read_at=datetime.utcnow() - timedelta(hours=10)))

    print("  Created 3 notices")

    db.commit()
    print("Seed complete! Demo credentials:")
    print("  admin1 / password123")
    print("  manager1 / password123  (depot_manager, Noida Sec 37)")
    print("  operator1 / password123 (control_operator)")
    print("  driver1 / password123   (driver, Noida Sec 37)")
    print("  conductor1 / password123")


if __name__ == "__main__":
    db = SessionLocal()
    try:
        seed(db)
    finally:
        db.close()
