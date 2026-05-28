import { useEffect } from "react";
import { useParams } from "react-router-dom";
import { useQuery, useMutation } from "@tanstack/react-query";
import { getNotice, markNoticeRead, getNoticeReceipts } from "../../api";
import { format } from "date-fns";
import { useAuthStore } from "../../store/authStore";

export default function NoticeDetail() {
  const { id } = useParams<{ id: string }>();
  const user = useAuthStore((s) => s.user);

  const { data: notice } = useQuery({
    queryKey: ["notice", id],
    queryFn: () => getNotice(Number(id)),
  });

  const { data: receipts } = useQuery({
    queryKey: ["receipts", id],
    queryFn: () => getNoticeReceipts(Number(id)),
    enabled: user?.role === "admin",
  });

  const readMutation = useMutation({ mutationFn: markNoticeRead });

  useEffect(() => {
    if (notice && !notice.is_read) {
      readMutation.mutate(Number(id));
    }
  }, [notice?.id]);

  if (!notice) return <div className="p-8 text-center text-gray-400">Loading...</div>;

  return (
    <div className="p-6 max-w-2xl">
      <h1 className="text-xl font-bold text-gray-900 mb-1">{notice.title}</h1>
      <p className="text-sm text-gray-400 mb-6">
        Published {format(new Date(notice.publish_at), "d MMMM yyyy HH:mm")}
      </p>

      <div className="bg-white border rounded-xl p-5 mb-6">
        <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">{notice.body}</p>
      </div>

      {user?.role === "admin" && receipts && (
        <div className="bg-white border rounded-xl p-5">
          <h3 className="font-medium text-gray-800 mb-3">Read receipts ({receipts.length})</h3>
          {receipts.length === 0 ? (
            <p className="text-sm text-gray-400">No one has read this yet</p>
          ) : (
            <div className="space-y-2">
              {receipts.map((r) => (
                <div key={r.user_id} className="flex justify-between text-sm">
                  <span className="text-gray-700">{r.user?.full_name ?? `User #${r.user_id}`}</span>
                  <span className="text-gray-400">{format(new Date(r.read_at), "d MMM HH:mm")}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
