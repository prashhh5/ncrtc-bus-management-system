"""
Tick script: runs in background, inserts a new GPS ping per active vehicle every 5 seconds.
Vehicles follow their route path using linear interpolation between stop coordinates.
State is in-memory only -- vehicles restart their route on script restart (fine for demo).
"""
import os
import time
import random
import math
from datetime import datetime, date
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, joinedload

DATABASE_URL = os.environ.get("DATABASE_URL", "postgresql://ncrtc:ncrtc_pass@localhost:5432/ncrtcdb")

engine = create_engine(DATABASE_URL, pool_pre_ping=True)
Session = sessionmaker(bind=engine)

# Import models directly (tick runs in its own container with the same code)
import sys
sys.path.insert(0, "/app")
from app.models import Vehicle, Duty, Route, RouteStop, Stop, GpsPing, Depot

TICK_INTERVAL = 5  # seconds
SPEED_KMH_BASE = 28.0

# Approximate GPS paths matching seed data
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
        (28.6785, 77.4364), (28.6820, 77.4450), (28.6900, 77.4700),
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
        (28.6355, 77.3707), (28.6390, 77.3500), (28.6411, 77.3383),
        (28.6480, 77.3800), (28.6510, 77.3900), (28.6551, 77.4312),
    ],
}

# step index per vehicle_id (in-memory)
vehicle_step: dict[int, int] = {}


def haversine_km(lat1, lng1, lat2, lng2) -> float:
    R = 6371
    dlat = math.radians(lat2 - lat1)
    dlng = math.radians(lng2 - lng1)
    a = math.sin(dlat / 2) ** 2 + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(dlng / 2) ** 2
    return R * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def get_active_vehicles(db):
    today = date.today()
    duties = (
        db.query(Duty)
        .options(joinedload(Duty.route))
        .filter(
            Duty.date == today,
            Duty.status.in_(["published", "acknowledged"]),
        )
        .all()
    )
    return duties


def tick_vehicle(db, duty: Duty):
    route_code = duty.route.code if duty.route else None
    path = ROUTE_PATHS.get(route_code)

    if not path:
        # Fallback: get depot coords and just jitter in place
        depot = db.query(Depot).filter(Depot.id == duty.depot_id).first()
        if not depot:
            return
        lat = depot.lat + random.uniform(-0.008, 0.008)
        lng = depot.lng + random.uniform(-0.008, 0.008)
        db.add(GpsPing(
            vehicle_id=duty.vehicle_id,
            ts=datetime.utcnow(),
            lat=lat, lng=lng,
            speed_kmh=0.0, ignition_on=True,
        ))
        return

    vid = duty.vehicle_id
    step = vehicle_step.get(vid, 0)

    # Interpolate position between two waypoints based on step
    total_steps = len(path) * 8  # ~8 ticks per waypoint segment
    path_idx = (step % total_steps) / 8
    seg = int(path_idx)
    t = path_idx - seg

    if seg >= len(path) - 1:
        seg = len(path) - 2
        t = 1.0

    p1 = path[seg]
    p2 = path[seg + 1]
    lat = p1[0] + (p2[0] - p1[0]) * t + random.uniform(-0.0001, 0.0001)
    lng = p1[1] + (p2[1] - p1[1]) * t + random.uniform(-0.0001, 0.0001)

    dist = haversine_km(p1[0], p1[1], p2[0], p2[1])
    speed = (dist / (TICK_INTERVAL / 3600)) if dist > 0 else SPEED_KMH_BASE
    speed = max(5.0, min(speed + random.uniform(-5, 5), 60.0))

    db.add(GpsPing(
        vehicle_id=duty.vehicle_id,
        ts=datetime.utcnow(),
        lat=round(lat, 6),
        lng=round(lng, 6),
        speed_kmh=round(speed, 1),
        ignition_on=True,
    ))

    vehicle_step[vid] = step + 1


def run():
    print(f"Tick script started. Updating vehicles every {TICK_INTERVAL}s...")
    time.sleep(15)  # wait for backend + seed to finish on startup

    while True:
        try:
            db = Session()
            duties = get_active_vehicles(db)
            if duties:
                for duty in duties:
                    tick_vehicle(db, duty)
                db.commit()
                print(f"[{datetime.utcnow().strftime('%H:%M:%S')}] Ticked {len(duties)} vehicles")
            else:
                print(f"[{datetime.utcnow().strftime('%H:%M:%S')}] No active duties today")
            db.close()
        except Exception as e:
            print(f"Tick error: {e}")
        time.sleep(TICK_INTERVAL)


if __name__ == "__main__":
    run()
