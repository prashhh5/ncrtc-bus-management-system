import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { getNotices, markNoticeRead } from "../../api";
import { format } from "date-fns";
import { useAuthStore } from "../../store/authStore";

export default function NoticeList() {
  const user = useAuthStore((s) => s.user);
  const navigate = useNavigate();
  const qc = useQueryClient();

  const { data: notices, isLoading } = useQuery({
    queryKey: ["notices"],
    queryFn: () => getNotices(),
  });

  const readMutation = useMutation({
    mutationFn: markNoticeRead,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notices"] }),
  });

  const isAdmin = user?.role === "admin";

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-bold text-gray-900">Notices</h1>
        {isAdmin && (
          <Link to="/notices/new" className="btn-primary">+ Create notice</Link>
        )}
      </div>

      {isLoading ? (
        <div className="text-center py-8 text-gray-400">Loading...</div>
      ) : notices?.length === 0 ? (
        <div className="text-center py-8 text-gray-400">No notices</div>
      ) : (
        <div className="space-y-3">
          {notices?.map((n) => (
            <div key={n.id}
              className={`bg-white border rounded-xl p-4 transition-shadow hover:shadow-sm cursor-pointer ${!n.is_read ? "border-blue-200" : ""}`}
              onClick={() => { readMutation.mutate(n.id); navigate(`/notices/${n.id}`); }}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    {!n.is_read && (
                      <span className="w-2 h-2 rounded-full bg-blue-500 shrink-0" />
                    )}
                    <h3 className={`font-medium text-gray-900 truncate ${!n.is_read ? "font-semibold" : ""}`}>
                      {n.title}
                    </h3>
                  </div>
                  <p className="text-sm text-gray-500 line-clamp-1">{n.body.slice(0, 100)}</p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-xs text-gray-400">{format(new Date(n.publish_at), "d MMM yyyy")}</p>
                  <AudienceBadge audience={n.audience_json} />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function AudienceBadge({ audience }: { audience: Record<string, unknown> }) {
  let label = "All";
  if (audience.type === "role") label = String(audience.role);
  if (audience.type === "depot") label = "Depot";
  return (
    <span className="text-xs px-1.5 py-0.5 rounded bg-gray-100 text-gray-500 mt-0.5 inline-block">
      {label}
    </span>
  );
}
