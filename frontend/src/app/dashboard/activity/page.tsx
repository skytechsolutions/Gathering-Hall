"use client";

import { useQuery } from "@tanstack/react-query";
import { Activity, AlertCircle, RefreshCw } from "lucide-react";
import { PermissionGuard } from "@/components/auth/permission-guard";
import { useAuth } from "@/context/auth-context";
import { STAFF_PERMISSIONS } from "@/lib/permissions";
import { activityApi } from "@/services/api/activity.api";

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-PK", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Karachi",
  }).format(new Date(value));
}

function formatDetails(details: Record<string, unknown> | null) {
  if (!details) return null;
  return Object.entries(details)
    .map(([key, value]) => {
      const label = key.replace(/([A-Z])/g, " $1").replace(/^./, (letter) => letter.toUpperCase());
      const text = typeof value === "string" ? value : JSON.stringify(value);
      return text ? `${label}: ${text}` : null;
    })
    .filter(Boolean)
    .join(" · ");
}

export default function ActivityPage() {
  const { hasPermission } = useAuth();
  const canView = hasPermission(STAFF_PERMISSIONS.MANAGE_BOOKINGS);
  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ["recent-activity"],
    queryFn: activityApi.getRecent,
    enabled: canView,
  });

  if (!canView) {
    return (
      <PermissionGuard
        required={STAFF_PERMISSIONS.MANAGE_BOOKINGS}
        title="Activity access restricted"
      >
        {null}
      </PermissionGuard>
    );
  }

  if (isLoading) {
    return <div className="p-8 text-center text-sm text-[#6c726d]">Loading activity…</div>;
  }

  if (error || !data) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-rose-800">
        <p className="flex items-center gap-2 font-semibold">
          <AlertCircle className="h-4 w-4" />
          Could not load activity
        </p>
        <p className="mt-2 text-sm">{error instanceof Error ? error.message : "Try again."}</p>
        <button
          type="button"
          onClick={() => refetch()}
          className="mt-3 inline-flex items-center gap-2 rounded-lg bg-[#1e382b] px-3 py-2 text-xs font-semibold text-white"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? "animate-spin" : ""}`} />
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <header className="flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#1e382b]/10 text-[#1e382b]">
          <Activity className="h-5 w-5" />
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-[#7a6f60]">Audit trail</p>
          <h1 className="text-2xl font-bold text-[#1f2421]">Recent activity</h1>
        </div>
      </header>

      {data.activities.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#d6cec3] bg-[#faf7f2] p-8 text-center">
          <p className="font-semibold text-[#1f2421]">No activity recorded yet</p>
          <p className="mt-1 text-sm text-[#6c726d]">Booking and task changes will appear here.</p>
        </div>
      ) : (
        <ol className="space-y-3">
          {data.activities.map((entry) => (
            <li
              key={entry.id}
              className="rounded-2xl border border-[#e5ded4] bg-[#faf7f2] p-4 shadow-sm"
            >
              <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
                <div>
                  <p className="font-semibold text-[#1f2421]">
                    {entry.action.toLowerCase().replace(/_/g, " ")}
                  </p>
                  <p className="mt-1 text-xs text-[#7a6f60]">
                    {entry.user?.name || "System"} · {formatDate(entry.createdAt)}
                  </p>
                </div>
                {formatDetails(entry.details) ? (
                  <p className="max-w-2xl break-words text-xs text-[#6c726d]">
                    {formatDetails(entry.details)}
                  </p>
                ) : null}
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
