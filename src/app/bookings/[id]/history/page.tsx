import Link from "next/link";
import { notFound } from "next/navigation";
import { ActivityEntry } from "@/components/activity-entry";
import { requireRole } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/ui/page-header";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ page?: string }>;
};

const pageSize = 50;

function pageLink(id: string, page: number) {
  return page === 1 ? `/bookings/${id}/history` : `/bookings/${id}/history?page=${page}`;
}

export default async function BookingHistoryPage({ params, searchParams }: Props) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  await requireRole(["ADMIN", "STAFF"]);
  const page = Math.max(1, Number.parseInt(query.page ?? "1", 10) || 1);
  const supabase = await createSupabaseServerClient();

  const [{ data: booking, error: bookingError }, { data: logs, error: logsError, count }] = await Promise.all([
    supabase
      .from("bookings")
      .select("id, booking_number, booking_date, customers(full_name)")
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("activity_logs")
      .select("id, action, actor_name, details, created_at, booking_id", { count: "exact" })
      .eq("booking_id", id)
      .order("created_at", { ascending: false })
      .range((page - 1) * pageSize, page * pageSize - 1),
  ]);
  if (bookingError) throw new Error(`Could not load booking: ${bookingError.message}`);
  if (logsError) throw new Error(`Could not load booking history: ${logsError.message}`);
  if (!booking) notFound();

  const customer = Array.isArray(booking.customers) ? booking.customers[0] : booking.customers;
  const totalPages = Math.max(1, Math.ceil((count ?? 0) / pageSize));

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        eyebrow={`Booking history · ${booking.booking_number ?? "Booking"}`}
        title={customer?.full_name ?? "Booking history"}
        description={`Event date ${new Intl.DateTimeFormat("en-US", { dateStyle: "long" }).format(new Date(`${booking.booking_date}T00:00:00`))}`}
        actions={(
          <Link href={`/bookings/${id}`} className="inline-flex min-h-9 items-center rounded-lg border border-hairline px-3 py-2 text-xs font-semibold text-body hover:bg-surface-card">
            Back to booking
          </Link>
        )}
      />

      <section className="rounded-xl border border-hairline bg-canvas p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-ink">Change history</h2>
            <p className="mt-1 text-sm text-mute">Status changes and booking edits, including the actor and timestamp.</p>
          </div>
          <span className="shrink-0 rounded-full bg-surface-card px-3 py-1 text-xs font-semibold text-body">{count ?? 0} events</span>
        </div>

        {(logs ?? []).length === 0 ? (
          <p className="mt-5 rounded-xl border border-dashed border-hairline p-6 text-center text-sm text-mute">
            No history has been recorded for this booking yet.
          </p>
        ) : (
          <ol className="mt-5 divide-y divide-hairline-soft">
            {(logs ?? []).map((log) => (
              <ActivityEntry
                key={log.id}
                action={log.action}
                actorName={log.actor_name}
                bookingId={log.booking_id}
                bookingNumber={booking.booking_number}
                bookingDate={booking.booking_date}
                details={log.details}
                timestamp={log.created_at}
              />
            ))}
          </ol>
        )}

        {totalPages > 1 ? (
          <div className="mt-5 flex items-center justify-between border-t border-hairline-soft pt-4">
            {page > 1 ? <Link href={pageLink(id, page - 1)} className="text-sm font-semibold text-primary hover:underline">← Newer</Link> : <span />}
            <span className="text-xs text-mute">Page {page} of {totalPages}</span>
            {page < totalPages ? <Link href={pageLink(id, page + 1)} className="text-sm font-semibold text-primary hover:underline">Older →</Link> : <span />}
          </div>
        ) : null}
      </section>
    </div>
  );
}
