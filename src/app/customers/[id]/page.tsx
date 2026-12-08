import Link from "next/link";
import { notFound } from "next/navigation";
import type { BookingStatus } from "@/lib/auth/permissions";
import { isAdmin } from "@/lib/auth/permissions";
import { requireRole } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getBookingStatusLabel, getBookingStatusStyle, getEffectiveBookingStatus } from "@/lib/booking/booking-state";
import { toWhatsAppHref } from "@/lib/customers/phone";
import { PageHeader } from "@/components/ui/page-header";

type Props = {
  params: Promise<{ id: string }>;
};

function InfoCard({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0 rounded-xl bg-surface-soft p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-mute">{label}</p>
      <div className="mt-1.5 break-words text-sm font-medium text-ink">{children || "—"}</div>
    </div>
  );
}

function BookingHistoryCard({
  booking,
  today,
}: {
  booking: {
    id: string;
    booking_number: string | null;
    booking_date: string;
    day_name: string | null;
    shift: string;
    event_type: string | null;
    status: BookingStatus;
    hold_expires_at: string | null;
  };
  today: string;
}) {
  const status = getEffectiveBookingStatus(booking.status, booking.hold_expires_at);

  return (
    <Link
      href={`/bookings/${booking.id}`}
      className="block rounded-lg border border-hairline bg-canvas p-4 transition hover:bg-surface-soft"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-semibold text-ink">{booking.event_type ?? "Event not decided"}</p>
          <p className="mt-1 text-sm text-body">
            {new Intl.DateTimeFormat("en-US", { weekday: "short", year: "numeric", month: "short", day: "numeric" })
              .format(new Date(`${booking.booking_date}T00:00:00`))}
          </p>
        </div>
        <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${getBookingStatusStyle(status)}`}>
          {getBookingStatusLabel(status)}
        </span>
      </div>
      <p className="mt-3 text-xs text-mute">
        {booking.booking_number ?? "Booking"} · {booking.day_name ?? ""} · {booking.shift === "DAY" ? "Day" : "Night"}
        {booking.booking_date === today ? " · Today" : ""}
      </p>
    </Link>
  );
}

export default async function CustomerProfilePage({ params }: Props) {
  const [user, { id }] = await Promise.all([requireRole(["ADMIN", "STAFF"]), params]);
  const supabase = await createSupabaseServerClient();
  const [{ data: customer, error: customerError }, { data: bookings, error: bookingsError }] = await Promise.all([
    supabase
      .from("customers")
      .select("id, full_name, phone, whatsapp_number, address, reference_name, reference_phone, notes, created_at")
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("bookings")
      .select("id, booking_number, booking_date, day_name, shift, event_type, status, hold_expires_at")
      .eq("customer_id", id)
      .order("booking_date", { ascending: false }),
  ]);

  if (customerError) {
    throw new Error(`Could not load customer: ${customerError.message}`);
  }
  if (bookingsError) {
    throw new Error(`Could not load customer booking history: ${bookingsError.message}`);
  }
  if (!customer) {
    notFound();
  }

  const today = new Date();
  const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  const history = (bookings ?? []).map((booking) => ({
    ...booking,
    status: booking.status as BookingStatus,
  }));
  const upcoming = history
    .filter((booking) => booking.booking_date >= todayKey)
    .sort((a, b) => a.booking_date.localeCompare(b.booking_date));
  const previous = history.filter((booking) => booking.booking_date < todayKey);
  const whatsappHref = toWhatsAppHref(customer.whatsapp_number ?? customer.phone ?? "");

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader
        eyebrow={`Customer since ${new Date(customer.created_at).toLocaleDateString()}`}
        title={customer.full_name}
        description={customer.phone ?? "No phone number"}
        actions={(
          <>
            {whatsappHref ? (
              <a
                href={whatsappHref}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-10 items-center justify-center rounded-lg bg-success-deep px-4 py-2 text-sm font-semibold text-white hover:brightness-110"
              >
                WhatsApp
              </a>
            ) : null}
            {isAdmin(user.role) ? (
              <Link
                href={`/customers/${customer.id}/edit`}
                className="inline-flex min-h-10 items-center justify-center rounded-lg border border-hairline bg-canvas px-4 py-2 text-sm font-semibold text-ink hover:bg-surface-card"
              >
                Edit
              </Link>
            ) : null}
            <Link
              href="/customers"
              className="inline-flex min-h-10 items-center justify-center rounded-lg border border-hairline bg-canvas px-4 py-2 text-sm font-semibold text-ink hover:bg-surface-card"
            >
              All customers
            </Link>
          </>
        )}
      />

      <section className="rounded-xl border border-hairline bg-canvas p-4 sm:p-5">
        <h2 className="text-sm font-semibold text-ink">Contact information</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <InfoCard label="Phone number">{customer.phone}</InfoCard>
          <InfoCard label="WhatsApp number">{customer.whatsapp_number}</InfoCard>
          <InfoCard label="Address">{customer.address}</InfoCard>
          <InfoCard label="Reference">
            {customer.reference_name
              ? `${customer.reference_name}${customer.reference_phone ? ` · ${customer.reference_phone}` : ""}`
              : null}
          </InfoCard>
          <div className="sm:col-span-2">
            <InfoCard label="Notes">{customer.notes}</InfoCard>
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <div>
          <h2 className="text-sm font-semibold text-ink">Booking history</h2>
          <p className="mt-1 text-sm text-mute">{history.length} {history.length === 1 ? "event" : "events"} linked to this customer.</p>
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <section className="rounded-xl border border-hairline bg-canvas p-4">
            <h3 className="mb-2 text-sm font-semibold text-ink">Upcoming events <span className="font-normal text-mute">({upcoming.length})</span></h3>
            {upcoming.length ? (
              <div className="divide-y divide-hairline-soft">
                {upcoming.map((booking) => <BookingHistoryCard key={booking.id} booking={booking} today={todayKey} />)}
              </div>
            ) : <p className="text-sm text-mute">No upcoming events.</p>}
          </section>
          <section className="rounded-xl border border-hairline bg-canvas p-4">
            <h3 className="mb-2 text-sm font-semibold text-ink">Previous events <span className="font-normal text-mute">({previous.length})</span></h3>
            {previous.length ? (
              <div className="divide-y divide-hairline-soft">
                {previous.map((booking) => <BookingHistoryCard key={booking.id} booking={booking} today={todayKey} />)}
              </div>
            ) : <p className="text-sm text-mute">No previous events.</p>}
          </section>
        </div>
      </section>
    </div>
  );
}
