from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routers import (
    auth, depots, vehicles, users, stops,
    routes_router, duties, gps, incidents, notices
)

app = FastAPI(
    title="NCRTC Bus Management System",
    description="Capstone project - NSUT Delhi",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(depots.router)
app.include_router(vehicles.router)
app.include_router(users.router)
app.include_router(stops.router)
app.include_router(routes_router.router)
app.include_router(duties.router)
app.include_router(gps.router)
app.include_router(incidents.router)
app.include_router(notices.router)


@app.get("/health")
def health():
    return {"status": "ok"}
