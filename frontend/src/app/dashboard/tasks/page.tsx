"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { AlertCircle, ClipboardList, RefreshCw } from "lucide-react";
import { PermissionGuard } from "@/components/auth/permission-guard";
import { useAuth } from "@/context/auth-context";
import { getKarachiToday } from "@/lib/karachiDate";
import { getChecklistProgress } from "@/lib/checklist";
import { STAFF_PERMISSIONS } from "@/lib/permissions";
import { checklistApi } from "@/services/api/checklist.api";

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-PK", {
    dateStyle: "medium",
    timeZone: "Asia/Karachi",
  }).format(new Date(`${value}T12:00:00+05:00`));
}

export default function EventTasksPage() {
  const { user, hasPermission } = useAuth();
  const canView = hasPermission(STAFF_PERMISSIONS.MANAGE_EVENT_TASKS);
  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ["event-checklists"],
    queryFn: checklistApi.getEvents,
    enabled: canView,
  });

  if (!canView) {
    return (
      <PermissionGuard
        required={STAFF_PERMISSIONS.MANAGE_EVENT_TASKS}
        title="Event task access restricted"
      >
        {null}
      </PermissionGuard>
    );
  }

  if (isLoading) {
    return <div className="p-8 text-center text-sm text-[#6c726d]">Loading event tasks…</div>;
  }

  if (error || !data) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-rose-800">
        <p className="flex items-center gap-2 font-semibold">
          <AlertCircle className="h-4 w-4" />
          Could not load event tasks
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

  const today = getKarachiToday();
  const taskCount = data.events.reduce((count, event) => count + event.tasks.length, 0);
  const overdueCount = data.events.reduce(
    (count, event) => count + getChecklistProgress(event.tasks, today).overdue,
    0
  );

  return (
    <div className="space-y-5">
      <header className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#1e382b]/10 text-[#1e382b]">
            <ClipboardList className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[#7a6f60]">
              Event operations
            </p>
            <h1 className="text-2xl font-bold text-[#1f2421]">
              {user?.role === "STAFF" ? "My assigned tasks" : "Event checklists"}
            </h1>
            <p className="text-sm text-[#6c726d]">
              {user?.role === "STAFF"
                ? "Update the status of tasks assigned to you."
                : "Track assignments and preparation for confirmed events."}
            </p>
          </div>
        </div>
        {user?.role === "HALL_OWNER" ? (
          <Link
            href="/dashboard/tasks/templates"
            className="rounded-xl border border-[#d6cec3] bg-white px-4 py-2.5 text-sm font-semibold text-[#1f2421] hover:bg-[#f3eee6]"
          >
            Checklist templates
          </Link>
        ) : null}
      </header>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#e5ded4] bg-[#faf7f2] p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#7a6f60]">Events</p>
          <p className="mt-1 text-2xl font-bold text-[#1f2421]">{data.events.length}</p>
        </div>
        <div className="rounded-2xl border border-[#e5ded4] bg-[#faf7f2] p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#7a6f60]">Tasks</p>
          <p className="mt-1 text-2xl font-bold text-[#1f2421]">{taskCount}</p>
        </div>
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-rose-700">Overdue</p>
          <p className="mt-1 text-2xl font-bold text-rose-800">{overdueCount}</p>
        </div>
      </div>

      {data.events.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#d6cec3] bg-[#faf7f2] p-8 text-center">
          <p className="font-semibold text-[#1f2421]">
            {user?.role === "STAFF" ? "No tasks assigned" : "No confirmed events yet"}
          </p>
          <p className="mt-1 text-sm text-[#6c726d]">
            {user?.role === "STAFF"
              ? "Tasks assigned to you will appear here."
              : "A checklist is created automatically when a booking is confirmed."}
          </p>
        </div>
      ) : (
        <section className="grid gap-3 lg:grid-cols-2">
          {data.events.map((event) => {
            const progress = getChecklistProgress(event.tasks, today);
            return (
              <article
                key={event.id}
                className="rounded-2xl border border-[#e5ded4] bg-[#faf7f2] p-4 shadow-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#7a6f60]">
                      {event.booking.bookingNumber}
                    </p>
                    <h2 className="mt-1 truncate text-lg font-bold text-[#1f2421]">
                      {event.booking.customerName}
                    </h2>
                    <p className="mt-1 text-sm text-[#5c5449]">
                      {formatDate(event.booking.eventDate)} ·{" "}
                      {event.booking.session === "DAY" ? "Day" : "Night"} · {event.booking.hall.name}
                    </p>
                    <p className="mt-0.5 text-xs text-[#7a6f60]">{event.booking.eventType}</p>
                  </div>
                  <Link
                    href={`/dashboard/tasks/${event.booking.id}`}
                    className="shrink-0 rounded-lg bg-[#1e382b]/10 px-3 py-2 text-xs font-semibold text-[#1e382b] hover:bg-[#1e382b]/15"
                  >
                    Manage
                  </Link>
                </div>
                <div className="mt-5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#5c5449]">Checklist progress</span>
                    <span className="font-bold text-[#1f2421]">
                      {progress.completed}/{event.tasks.length} complete · {progress.percent}%
                    </span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#ebe3d7]">
                    <div
                      className="h-full rounded-full bg-[#1e382b] transition-all"
                      style={{ width: `${progress.percent}%` }}
                    />
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold">
                  <span className="rounded-full bg-[#ebe3d7] px-2.5 py-1 text-[#5c5449]">
                    {progress.pending} pending
                  </span>
                  {progress.overdue ? (
                    <span className="rounded-full bg-rose-100 px-2.5 py-1 text-rose-700">
                      {progress.overdue} overdue
                    </span>
                  ) : null}
                  <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-emerald-800">
                    {progress.completed} completed
                  </span>
                </div>
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
}
