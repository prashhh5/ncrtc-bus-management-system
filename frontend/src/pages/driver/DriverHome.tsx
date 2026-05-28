import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getDuties, getNotices, acknowledgeDuty, triggerPanic, markNoticeRead } from "../../api";
import { useAuthStore } from "../../store/authStore";
import { format } from "date-fns";
import type { Duty, Notice } from "../../types";

type Tab = "duty" | "notices";

export default function DriverHome() {
  const { user, logout } = useAuthStore();
  const qc = useQueryClient();
  const [tab, setTab] = useState<Tab>("duty");
  const [panicSent, setPanicSent] = useState(false);
  const [selectedNotice, setSelectedNotice] = useState<Notice | null>(null);

  const today = format(new Date(), "yyyy-MM-dd");

  const { data: duties } = useQuery({
    queryKey: ["driver-duties"],
    queryFn: () => getDuties({ date_from: today, date_to: today }),
  });

  const { data: notices } = useQuery({
    queryKey: ["driver-notices"],
    queryFn: () => getNotices(),
    refetchInterval: 30_000,
  });

  const todayDuty = duties?.[0] ?? null;
  const unreadCount = notices?.filter((n) => !n.is_read).length ?? 0;

  const ackMutation = useMutation({
    mutationFn: (id: number) => acknowledgeDuty(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["driver-duties"] }),
  });

  const panicMutation = useMutation({
    mutationFn: () => {
      if (!todayDuty) throw new Error("No active duty");
      return triggerPanic({
        vehicle_id: todayDuty.vehicle_id,
        depot_id: todayDuty.depot_id,
      });
    },
    onSuccess: () => setPanicSent(true),
  });

  const readMutation = useMutation({
    mutationFn: markNoticeRead,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["driver-notices"] }),
  });

  function handlePanic() {
    if (panicSent) return;
    if (!confirm("Send PANIC ALERT? This will create a P1 incident and alert the control room.")) return;
    panicMutation.mutate();
  }

  function openNotice(n: Notice) {
    setSelectedNotice(n);
    if (!n.is_read) readMutation.mutate(n.id);
  }

  // Notice detail view
  if (selectedNotice) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col max-w-md mx-auto">
        <header className="bg-brand-900 text-white px-4 py-3 flex items-center gap-3">
          <button onClick={() => setSelectedNotice(null)} className="text-blue-200 text-lg">←</button>
          <h1 className="font-semibold text-sm flex-1 truncate">{selectedNotice.title}</h1>
        </header>
        <div className="flex-1 p-4">
          <p className="text-xs text-gray-400 mb-3">
            {format(new Date(selectedNotice.publish_at), "d MMMM yyyy, HH:mm")}
          </p>
          <p className="text-sm text-gray-800 whitespace-pre-wrap leading-relaxed">{selectedNotice.body}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col max-w-md mx-auto">
      {/* Header */}
      <header className="bg-brand-900 text-white px-4 py-3">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs text-blue-300 uppercase tracking-wide">NCRTC BMS</p>
            <p className="font-semibold text-sm">{user?.full_name}</p>
          </div>
          <button onClick={() => { logout(); window.location.href = "/login"; }}
            className="text-xs text-blue-300 hover:text-white">Sign out</button>
        </div>
      </header>

      {/* Tabs */}
      <div className="flex border-b bg-white">
        <button onClick={() => setTab("duty")}
          className={`flex-1 py-3 text-sm font-medium transition-colors ${tab === "duty" ? "text-blue-600 border-b-2 border-blue-600" : "text-gray-500"}`}>
          My Duty
        </button>
        <button onClick={() => setTab("notices")}
          className={`flex-1 py-3 text-sm font-medium transition-colors relative ${tab === "notices" ? "text-blue-600 border-b-2 border-blue-600" : "text-gray-500"}`}>
          Notices
          {unreadCount > 0 && (
            <span className="absolute top-2 right-6 bg-red-500 text-white text-xs w-4 h-4 rounded-full flex items-center justify-center">
              {unreadCount}
            </span>
          )}
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 p-4">
        {tab === "duty" && (
          <DutyTab
            duty={todayDuty}
            onAcknowledge={() => todayDuty && ackMutation.mutate(todayDuty.id)}
            ackLoading={ackMutation.isPending}
            onPanic={handlePanic}
            panicLoading={panicMutation.isPending}
            panicSent={panicSent}
          />
        )}
        {tab === "notices" && (
          <NoticesTab notices={notices ?? []} onOpen={openNotice} />
        )}
      </div>
    </div>
  );
}

// ─── Duty tab ────────────────────────────────────────────────────────────────

function DutyTab({
  duty, onAcknowledge, ackLoading, onPanic, panicLoading, panicSent,
}: {
  duty: Duty | null;
  onAcknowledge: () => void;
  ackLoading: boolean;
  onPanic: () => void;
  panicLoading: boolean;
  panicSent: boolean;
}) {
  if (!duty) {
    return (
      <div className="text-center py-12">
        <p className="text-2xl mb-2">😴</p>
        <p className="text-gray-500 text-sm">No duty assigned for today</p>
      </div>
    );
  }

  const statusColors: Record<string, string> = {
    published:    "bg-blue-100 text-blue-700",
    acknowledged: "bg-green-100 text-green-700",
    completed:    "bg-gray-100 text-gray-600",
  };

  return (
    <div className="space-y-4">
      {/* Duty card */}
      <div className="bg-white rounded-xl border p-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-semibold text-gray-800">Today's Duty</h2>
          <span className={`text-xs px-2 py-0.5 rounded font-medium ${statusColors[duty.status] ?? "bg-gray-100 text-gray-600"}`}>
            {duty.status}
          </span>
        </div>

        <div className="space-y-2 text-sm">
          <DutyRow icon="🚌" label="Vehicle" value={duty.vehicle?.reg_no ?? `#${duty.vehicle_id}`} />
          <DutyRow icon="🛣️" label="Route" value={duty.route ? `${duty.route.code} – ${duty.route.name}` : `Route #${duty.route_id}`} />
          <DutyRow icon="🏢" label="Depot" value={duty.vehicle?.depot?.name ?? `Depot #${duty.depot_id}`} />
          <DutyRow icon="⏰" label="Shift" value={`${duty.start_time} – ${duty.end_time}`} />
          {duty.ack_at && (
            <DutyRow icon="✅" label="Acknowledged" value={format(new Date(duty.ack_at), "HH:mm")} />
          )}
        </div>

        {duty.status === "published" && (
          <button
            onClick={onAcknowledge}
            disabled={ackLoading}
            className="mt-4 w-full bg-green-600 text-white py-3 rounded-xl font-semibold text-sm hover:bg-green-700 disabled:opacity-50"
          >
            {ackLoading ? "Acknowledging..." : "Acknowledge Duty"}
          </button>
        )}
      </div>

      {/* Route stops */}
      {duty.route && duty.route.stops.length > 0 && (
        <div className="bg-white rounded-xl border p-4">
          <h3 className="font-medium text-gray-700 mb-3 text-sm">Route Stops</h3>
          <div className="space-y-2">
            {duty.route.stops.map((rs, i) => (
              <div key={rs.id} className="flex items-center gap-3 text-sm">
                <div className="flex flex-col items-center">
                  <div className={`w-2 h-2 rounded-full ${i === 0 ? "bg-green-500" : i === duty.route!.stops.length - 1 ? "bg-red-500" : "bg-blue-400"}`} />
                  {i < duty.route!.stops.length - 1 && <div className="w-0.5 h-4 bg-gray-200" />}
                </div>
                <div className="flex-1">
                  <span className="text-gray-700">{rs.stop.name}</span>
                </div>
                <span className="text-gray-400 text-xs">+{rs.planned_offset_min} min</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Panic button */}
      <div className="bg-white rounded-xl border p-4">
        <p className="text-xs text-gray-500 text-center mb-3">
          Only use in an emergency. This alerts the control room immediately.
        </p>
        <button
          onClick={onPanic}
          disabled={panicLoading || panicSent}
          className={`w-full py-5 rounded-xl font-bold text-lg transition-all ${
            panicSent
              ? "bg-gray-200 text-gray-500 cursor-not-allowed"
              : "bg-red-600 text-white hover:bg-red-700 active:scale-95 shadow-lg shadow-red-200"
          }`}
        >
          {panicSent ? "⚠️ Alert Sent" : panicLoading ? "Sending..." : "🚨 PANIC"}
        </button>
        {panicSent && (
          <p className="text-xs text-green-600 text-center mt-2 font-medium">
            Control room has been notified. Help is on the way.
          </p>
        )}
      </div>
    </div>
  );
}

function DutyRow({ icon, label, value }: { icon: string; label: string; value: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-base w-5 text-center">{icon}</span>
      <span className="text-gray-500 w-20 shrink-0">{label}</span>
      <span className="text-gray-800 font-medium">{value}</span>
    </div>
  );
}

// ─── Notices tab ─────────────────────────────────────────────────────────────

function NoticesTab({ notices, onOpen }: { notices: Notice[]; onOpen: (n: Notice) => void }) {
  if (notices.length === 0) {
    return (
      <div className="text-center py-12">
        <p className="text-2xl mb-2">📭</p>
        <p className="text-gray-500 text-sm">No notices for you</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {notices.map((n) => (
        <button
          key={n.id}
          onClick={() => onOpen(n)}
          className={`w-full text-left bg-white rounded-xl border p-4 hover:shadow-sm transition-shadow ${!n.is_read ? "border-blue-200" : ""}`}
        >
          <div className="flex items-start gap-2">
            {!n.is_read && <span className="w-2 h-2 rounded-full bg-blue-500 mt-1.5 shrink-0" />}
            <div className="flex-1 min-w-0">
              <p className={`text-sm truncate ${!n.is_read ? "font-semibold text-gray-900" : "text-gray-700"}`}>
                {n.title}
              </p>
              <p className="text-xs text-gray-400 mt-0.5">
                {format(new Date(n.publish_at), "d MMM yyyy")}
              </p>
            </div>
          </div>
        </button>
      ))}
    </div>
  );
}
