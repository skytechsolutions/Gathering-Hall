import Link from "next/link";
import { ActivityEntry } from "@/components/activity-entry";
import { requireRole } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { BookingStatus } from "@/lib/auth/permissions";
import { PageHeader } from "@/components/ui/page-header";

type Props = {
  searchParams: Promise<{ search?: string; from?: string; to?: string; status?: string; staff?: string; page?: string }>;
};

const pageSize = 50;
const bookingStatuses: BookingStatus[] = ["HOLD", "CONFIRMED", "COMPLETED", "CANCELLED", "REJECTED", "EXPIRED"];
const inputClass = "w-full rounded-lg border border-hairline bg-canvas px-3 py-2.5 text-sm text-ink outline-none focus:border-primary focus:ring-2 focus:ring-primary/10";

function validDate(value?: string) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return "";
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value ? "" : value;
}

function buildPageHref(page: number, filters: { search: string; from: string; to: string; status: string; staff: string }) {
  const params = new URLSearchParams();
  if (filters.search) params.set("search", filters.search);
  if (filters.from) params.set("from", filters.from);
  if (filters.to) params.set("to", filters.to);
  if (filters.status) params.set("status", filters.status);
  if (filters.staff) params.set("staff", filters.staff);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `/activity?${query}` : "/activity";
}

export default async function ActivityPage({ searchParams }: Props) {
  await requireRole(["ADMIN"]);
  const params = await searchParams;
  const search = (params.search ?? "").trim().slice(0, 80);
  const from = validDate(params.from);
  const to = validDate(params.to);
  const status = bookingStatuses.find((item) => item === params.status) ?? "";
  const staffId = params.staff ?? "";
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);
  const supabase = await createSupabaseServerClient();

  const [{ data: staff, error: staffError }, { data: logs, error: logsError, count }] = await Promise.all([
    supabase
      .from("users")
      .select("id, full_name")
      .eq("role", "STAFF")
      .order("full_name", { ascending: true }),
    (async () => {
      const needsBookingMatch = Boolean(status || search);
      const bookingSelect = needsBookingMatch
        ? "booking:bookings!inner(booking_number, booking_date, status)"
        : "booking:bookings(booking_number, booking_date, status)";
      let query = supabase
        .from("activity_logs")
        .select(`id, user_id, actor_name, booking_id, action, details, created_at, ${bookingSelect}`, { count: "exact" })
        .order("created_at", { ascending: false });
      if (from) query = query.gte("created_at", `${from}T00:00:00.000Z`);
      if (to) {
        const nextDay = new Date(`${to}T00:00:00.000Z`);
        nextDay.setUTCDate(nextDay.getUTCDate() + 1);
        query = query.lt("created_at", nextDay.toISOString());
      }
      if (status) query = query.eq("booking.status", status);
      if (search) query = query.ilike("booking.booking_number", `%${search.replace(/[%_*(),]/g, " ")}%`);
      if (staffId) query = query.eq("user_id", staffId);
      return query.range((page - 1) * pageSize, page * pageSize - 1);
    })(),
  ]);

  if (staffError) throw new Error(`Could not load staff filter options: ${staffError.message}`);
  if (logsError) throw new Error(`Could not load activity history: ${logsError.message}`);

  const totalPages = Math.max(1, Math.ceil((count ?? 0) / pageSize));
  const filters = { search, from, to, status, staff: staffId };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Administration"
        title="Activity log"
        description="Review staff activity and booking changes. Audit records are read-only."
      />

      <form method="GET" action="/activity" className="rounded-xl border border-hairline bg-canvas p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(12rem,1.4fr)_repeat(4,minmax(0,1fr))_auto]">
          <div>
            <label htmlFor="search" className="mb-1.5 block text-xs font-medium text-body">Search booking number</label>
            <input id="search" name="search" type="search" maxLength={80} defaultValue={search} placeholder="e.g. BK-000123" className={inputClass} />
          </div>
          <div>
            <label htmlFor="from" className="mb-1.5 block text-xs font-medium text-body">Activity from</label>
            <input id="from" name="from" type="date" defaultValue={from} className={inputClass} />
          </div>
          <div>
            <label htmlFor="to" className="mb-1.5 block text-xs font-medium text-body">Activity to</label>
            <input id="to" name="to" type="date" defaultValue={to} className={inputClass} />
          </div>
          <div>
            <label htmlFor="status" className="mb-1.5 block text-xs font-medium text-body">Current booking status</label>
            <select id="status" name="status" defaultValue={status} className={inputClass}>
              <option value="">All statuses</option>
              {bookingStatuses.map((item) => <option key={item} value={item}>{item.charAt(0) + item.slice(1).toLowerCase()}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="staff" className="mb-1.5 block text-xs font-medium text-body">Staff member</label>
            <select id="staff" name="staff" defaultValue={staffId} className={inputClass}>
              <option value="">All staff</option>
              {(staff ?? []).map((member) => <option key={member.id} value={member.id}>{member.full_name}</option>)}
            </select>
          </div>
          <div className="flex items-end gap-2">
            <button type="submit" className="min-h-10 flex-1 rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-white hover:bg-charcoal">Filter</button>
            <Link href="/activity" className="inline-flex min-h-10 items-center rounded-lg border border-hairline px-3 py-2 text-sm font-semibold text-body hover:bg-surface-card">Clear</Link>
          </div>
        </div>
      </form>

      <section className="rounded-xl border border-hairline bg-canvas p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-ink">Recent staff and booking activity</h2>
            <p className="mt-1 text-sm text-mute">{count ?? 0} matching records</p>
          </div>
          {totalPages > 1 ? <span className="text-xs text-mute">Page {page} of {totalPages}</span> : null}
        </div>

        {(logs ?? []).length === 0 ? (
          <p className="mt-5 rounded-xl border border-dashed border-hairline p-8 text-center text-sm text-mute">No activity matches these filters.</p>
        ) : (
          <ol className="mt-5 divide-y divide-hairline-soft">
            {(logs ?? []).map((log) => {
              const booking = Array.isArray(log.booking) ? log.booking[0] : log.booking;
              return (
                <ActivityEntry
                  key={log.id}
                  action={log.action}
                  actorName={log.actor_name}
                  bookingId={log.booking_id}
                  bookingNumber={booking?.booking_number ?? null}
                  bookingDate={booking?.booking_date ?? null}
                  details={log.details}
                  timestamp={log.created_at}
                />
              );
            })}
          </ol>
        )}

        {totalPages > 1 ? (
          <div className="mt-5 flex items-center justify-between border-t border-hairline-soft pt-4">
            {page > 1 ? <Link href={buildPageHref(page - 1, filters)} className="text-sm font-semibold text-primary hover:underline">← Newer</Link> : <span />}
            <span className="text-xs text-mute">Page {page} of {totalPages}</span>
            {page < totalPages ? <Link href={buildPageHref(page + 1, filters)} className="text-sm font-semibold text-primary hover:underline">Older →</Link> : <span />}
          </div>
        ) : null}
      </section>
    </div>
  );
}
