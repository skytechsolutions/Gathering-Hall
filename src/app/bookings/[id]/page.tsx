import Link from "next/link";
import { notFound } from "next/navigation";
import { BookingActions } from "@/app/bookings/booking-actions";
import { isAdmin } from "@/lib/auth/permissions";
import { requireRole } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getBookingStatusLabel, getBookingStatusStyle, getEffectiveBookingStatus } from "@/lib/booking/booking-state";
import { PageHeader } from "@/components/ui/page-header";

type Props = {
  params: Promise<{ id: string }>;
};

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0 rounded-xl bg-surface-soft p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-mute">{label}</p>
      <div className="mt-1.5 break-words text-sm font-medium text-ink">{children}</div>
    </div>
  );
}

export default async function BookingDetailsPage({ params }: Props) {
  const [user, { id }] = await Promise.all([requireRole(["ADMIN", "STAFF"]), params]);
  const admin = isAdmin(user.role);
  const supabase = await createSupabaseServerClient();
  const { data: booking, error } = await supabase
    .from("bookings")
    .select(
      "id, booking_number, booking_date, day_name, shift, event_type, status, hold_expires_at, guest_count, male_waiter_required, male_waiter_quantity, female_waiter_required, female_waiter_quantity, dj_required, stage_required, notes, created_at, customers(full_name, phone, address)",
    )
    .eq("id", id)
    .maybeSingle();

  if (error) {
    throw new Error(`Could not load booking details: ${error.message}`);
  }
  if (!booking) {
    notFound();
  }

  const customer = Array.isArray(booking.customers) ? booking.customers[0] : booking.customers;
  const status = getEffectiveBookingStatus(booking.status, booking.hold_expires_at);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        eyebrow={customer?.full_name ?? "Booking details"}
        title={booking.booking_number ?? "Booking"}
        description={`${new Intl.DateTimeFormat("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" }).format(new Date(`${booking.booking_date}T00:00:00`))} · ${booking.shift === "DAY" ? "Day" : "Night"} · ${booking.event_type ?? "Event type not decided"}`}
        actions={(
          <>
          <span className={`inline-flex w-fit rounded-full px-3 py-1.5 text-xs font-semibold ${getBookingStatusStyle(status)}`}>
            {getBookingStatusLabel(status)}
          </span>
            <Link href="/bookings" className="inline-flex min-h-9 items-center rounded-lg border border-hairline px-3 py-2 text-xs font-semibold text-body hover:bg-surface-card">
              Back to bookings
            </Link>
          </>
        )}
      />

      <section className="rounded-xl border border-hairline bg-canvas p-4 sm:p-5">
        <h2 className="text-sm font-semibold text-ink">Customer and event</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Detail label="Customer">{customer?.full_name ?? "—"}</Detail>
          <Detail label="Phone">{customer?.phone ?? "—"}</Detail>
          <Detail label="Event type">{booking.event_type ?? "Not decided yet"}</Detail>
          <Detail label="Guest count">{booking.guest_count}</Detail>
          {customer?.address ? <Detail label="Address">{customer.address}</Detail> : null}
          {booking.hold_expires_at && (status === "HOLD" || status === "EXPIRED") ? (
            <Detail label={status === "EXPIRED" ? "Hold expired" : "Hold expires"}>
              {new Date(booking.hold_expires_at).toLocaleString()}
            </Detail>
          ) : null}
        </div>
      </section>

      <section className="rounded-xl border border-hairline bg-canvas p-4 sm:p-5">
        <h2 className="text-sm font-semibold text-ink">Event requirements</h2>
        <dl className="mt-4 grid gap-3 sm:grid-cols-2">
          <Detail label="Male waiters">
            {booking.male_waiter_required ? `Required (${booking.male_waiter_quantity})` : "Not required"}
          </Detail>
          <Detail label="Female waiters">
            {booking.female_waiter_required ? `Required (${booking.female_waiter_quantity})` : "Not required"}
          </Detail>
          <Detail label="DJ">{booking.dj_required ? "Required" : "Not required"}</Detail>
          <Detail label="Stage">{booking.stage_required ? "Required" : "Not required"}</Detail>
        </dl>
        <div className="mt-3">
          <Detail label="Notes">{booking.notes || "No notes"}</Detail>
        </div>
      </section>

      <section className="rounded-xl border border-hairline bg-canvas p-4 sm:p-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-sm font-semibold text-ink">Booking actions</h2>
            <p className="mt-1 text-xs text-mute">
              Created {new Date(booking.created_at).toLocaleString()}
              {!admin ? " · Only an Admin can change this booking." : ""}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href={`/bookings/${booking.id}/history`}
              className="inline-flex min-h-9 items-center rounded-lg border border-hairline px-3 py-2 text-xs font-semibold text-ink hover:bg-surface-card"
            >
              Booking history
            </Link>
            {admin && status === "CONFIRMED" ? (
              <Link
                href={`/tasks/${booking.id}`}
                className="inline-flex min-h-9 items-center rounded-lg bg-primary/10 px-3 py-2 text-xs font-semibold text-primary hover:bg-primary/15"
              >
                Event checklist
              </Link>
            ) : null}
            {admin ? <BookingActions bookingId={booking.id} status={status} admin={admin} /> : null}
          </div>
        </div>
      </section>
    </div>
  );
}
