import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { createNotice, getDepots } from "../../api";
import { format } from "date-fns";

export default function CreateNotice() {
  const navigate = useNavigate();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [audienceType, setAudienceType] = useState("all");
  const [audienceRole, setAudienceRole] = useState("driver");
  const [audienceDepotId, setAudienceDepotId] = useState<number | "">("");
  const [publishAt, setPublishAt] = useState(format(new Date(), "yyyy-MM-dd'T'HH:mm"));
  const [error, setError] = useState("");

  const { data: depots } = useQuery({ queryKey: ["depots"], queryFn: getDepots });

  const mutation = useMutation({
    mutationFn: createNotice,
    onSuccess: (n) => navigate(`/notices/${n.id}`),
    onError: (e: any) => setError(e?.response?.data?.detail ?? "Failed to create notice"),
  });

  function buildAudience() {
    if (audienceType === "all") return { type: "all" };
    if (audienceType === "role") return { type: "role", role: audienceRole };
    if (audienceType === "depot") return { type: "depot", depot_id: audienceDepotId };
    return { type: "all" };
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    mutation.mutate({
      title,
      body,
      audience_json: buildAudience(),
      publish_at: new Date(publishAt).toISOString(),
    });
  }

  return (
    <div className="p-6 max-w-xl">
      <h1 className="text-xl font-bold text-gray-900 mb-6">Create Notice</h1>

      <form onSubmit={handleSubmit} className="bg-white border rounded-xl p-5 space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Title</label>
          <input value={title} onChange={(e) => setTitle(e.target.value)} required
            placeholder="Notice title"
            className="input" />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Body</label>
          <textarea value={body} onChange={(e) => setBody(e.target.value)} required
            rows={6} placeholder="Notice content..."
            className="input resize-none" />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Audience</label>
          <select value={audienceType} onChange={(e) => setAudienceType(e.target.value)} className="input mb-2">
            <option value="all">All users</option>
            <option value="role">By role</option>
            <option value="depot">By depot</option>
          </select>
          {audienceType === "role" && (
            <select value={audienceRole} onChange={(e) => setAudienceRole(e.target.value)} className="input">
              <option value="driver">Drivers</option>
              <option value="conductor">Conductors</option>
              <option value="depot_manager">Depot managers</option>
              <option value="control_operator">Control operators</option>
            </select>
          )}
          {audienceType === "depot" && (
            <select value={audienceDepotId} onChange={(e) => setAudienceDepotId(Number(e.target.value))} className="input">
              <option value="">Select depot</option>
              {depots?.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Publish at</label>
          <input type="datetime-local" value={publishAt} onChange={(e) => setPublishAt(e.target.value)}
            className="input" />
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}

        <div className="flex gap-3">
          <button type="submit" disabled={mutation.isPending} className="btn-primary">
            {mutation.isPending ? "Publishing..." : "Publish notice"}
          </button>
          <button type="button" onClick={() => navigate("/notices")} className="btn-secondary">Cancel</button>
        </div>
      </form>
    </div>
  );
}
