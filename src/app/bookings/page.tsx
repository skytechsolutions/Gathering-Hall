import Link from "next/link";
import { requireRole } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isAdmin } from "@/lib/auth/permissions";
import type { BookingStatus } from "@/lib/auth/permissions";
import { getBookingStatusLabel, getBookingStatusStyle, getEffectiveBookingStatus, isValidBookingDate } from "@/lib/booking/booking-state";
import { PageHeader } from "@/components/ui/page-header";
import { BookingActions } from "./booking-actions";

type Props = {
  searchParams: Promise<{ customer?: string; phone?: string; date?: string; shift?: string; status?: string }>;
};

type Booking = {
  id: string;
  booking_number: string | null;
  booking_date: string;
  day_name: string | null;
  shift: "DAY" | "NIGHT";
  event_type: string | null;
  status: BookingStatus;
  hold_expires_at: string | null;
  customers: { full_name: string; phone: string | null } | { full_name: string; phone: string | null }[] | null;
};

const statuses: BookingStatus[] = ["HOLD", "CONFIRMED", "CANCELLED", "EXPIRED", "REJECTED", "COMPLETED"];
const inputClass = "w-full rounded-xl border border-hairline bg-canvas px-3 py-2.5 text-sm text-ink outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/10";

function getCustomer(booking: Booking) {
  return Array.isArray(booking.customers) ? booking.customers[0] : booking.customers;
}

function formatBookingDate(date: string) {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(new Date(`${date}T00:00:00`));
}

function StatusBadge({ status }: { status: BookingStatus }) {
  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold ${getBookingStatusStyle(status)}`}>
      {getBookingStatusLabel(status)}
    </span>
  );
}

export default async function BookingsPage({ searchParams }: Props) {
  const [user, params] = await Promise.all([requireRole(["ADMIN", "STAFF"]), searchParams]);
  const admin = isAdmin(user.role);
  const customerSearch = params.customer?.trim() ?? "";
  const phoneSearch = params.phone?.trim() ?? "";
  const date = params.date && isValidBookingDate(params.date) ? params.date : "";
  const shift = params.shift === "DAY" || params.shift === "NIGHT" ? params.shift : "";
  const status = statuses.find((item) => item === params.status);
  const now = new Date();
  const nowIso = now.toISOString();
  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from("bookings")
    .select("id, booking_number, booking_date, day_name, shift, event_type, status, hold_expires_at, customers!inner(full_name, phone)")
    .order("booking_date", { ascending: true })
    .order("shift", { ascending: true });

  if (customerSearch) query = query.ilike("customers.full_name", `%${customerSearch}%`);
  if (phoneSearch) query = query.ilike("customers.phone", `%${phoneSearch}%`);
  if (date) query = query.eq("booking_date", date);
  if (shift) query = query.eq("shift", shift);
  if (status === "EXPIRED") {
    query = query.or(`status.eq.EXPIRED,and(status.eq.HOLD,hold_expires_at.lte.${nowIso})`);
  } else if (status === "HOLD") {
    query = query.eq("status", "HOLD").gt("hold_expires_at", nowIso);
  } else if (status) {
    query = query.eq("status", status);
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(`Could not load bookings: ${error.message}`);
  }

  const bookings = (data ?? []) as Booking[];
  const hasFilters = Boolean(customerSearch || phoneSearch || date || shift || status);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Booking management"
        title="Bookings"
        description="Find reservations, check their status, and open booking details."
        actions={(
          <Link
            href="/bookings/new"
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white transition hover:bg-primary-pressed"
          >
            <span aria-hidden="true" className="text-lg leading-none">+</span>
            New booking
          </Link>
        )}
      />

      <form action="/bookings" method="GET" className="rounded-xl border border-hairline bg-canvas p-4">
        <div className="mb-3">
          <h2 className="text-sm font-semibold text-ink">Find a booking</h2>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(11rem,1.2fr)_minmax(10rem,1fr)_repeat(3,minmax(8rem,1fr))_auto]">
          <div>
            <label htmlFor="customer" className="mb-1.5 block text-xs font-medium text-body">Customer name</label>
            <input id="customer" name="customer" type="search" placeholder="Search name" defaultValue={customerSearch} className={inputClass} />
          </div>
          <div>
            <label htmlFor="phone" className="mb-1.5 block text-xs font-medium text-body">Phone number</label>
            <input id="phone" name="phone" type="search" inputMode="tel" placeholder="Search phone" defaultValue={phoneSearch} className={inputClass} />
          </div>
          <div>
            <label htmlFor="date" className="mb-1.5 block text-xs font-medium text-body">Event date</label>
            <input id="date" name="date" type="date" defaultValue={date} className={inputClass} />
          </div>
          <div>
            <label htmlFor="shift" className="mb-1.5 block text-xs font-medium text-body">Shift</label>
            <select id="shift" name="shift" defaultValue={shift} className={inputClass}>
              <option value="">All shifts</option>
              <option value="DAY">Day</option>
              <option value="NIGHT">Night</option>
            </select>
          </div>
          <div>
            <label htmlFor="status" className="mb-1.5 block text-xs font-medium text-body">Status</label>
            <select id="status" name="status" defaultValue={status ?? ""} className={inputClass}>
              <option value="">All statuses</option>
              {statuses.map((item) => <option key={item} value={item}>{getBookingStatusLabel(item)}</option>)}
            </select>
          </div>
          <div className="flex items-end gap-2">
            <button type="submit" className="min-h-10 flex-1 rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-white transition hover:bg-charcoal">
              Search
            </button>
            {hasFilters ? (
              <Link href="/bookings" className="inline-flex min-h-10 items-center rounded-lg border border-hairline px-3 py-2 text-sm font-semibold text-body hover:bg-surface-card">
                Clear
              </Link>
            ) : null}
          </div>
        </div>
      </form>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium text-ink">{bookings.length} {bookings.length === 1 ? "booking" : "bookings"}</p>
        {!admin ? <p className="text-xs text-mute">Staff can create holds; booking changes require an Admin.</p> : null}
      </div>

      {bookings.length === 0 ? (
        <div className="rounded-xl border border-dashed border-hairline bg-canvas px-5 py-12 text-center">
          <h2 className="font-semibold text-ink">{hasFilters ? "No bookings match these filters" : "No bookings yet"}</h2>
          <p className="mt-1 text-sm text-mute">{hasFilters ? "Try changing or clearing the filters." : "Create a booking to get started."}</p>
          {!hasFilters ? (
            <Link href="/bookings/new" className="mt-4 inline-flex min-h-10 items-center rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-pressed">
              Create booking
            </Link>
          ) : null}
        </div>
      ) : (
        <>
          <div className="space-y-3 sm:hidden">
            {bookings.map((booking) => {
              const customer = getCustomer(booking);
              const effectiveStatus = getEffectiveBookingStatus(booking.status, booking.hold_expires_at, now.getTime());
              return (
                <article key={booking.id} className="rounded-xl border border-hairline bg-canvas p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Link href={`/bookings/${booking.id}`} className="font-semibold text-ink hover:text-primary">
                        {customer?.full_name ?? "Customer"}
                      </Link>
                      <p className="text-xs text-mute">{customer?.phone ?? "No phone number"}</p>
                    </div>
                    <StatusBadge status={effectiveStatus} />
                  </div>
                  <div className="mt-3 rounded-lg bg-surface-soft p-3">
                    <p className="text-sm font-semibold text-ink">{formatBookingDate(booking.booking_date)}</p>
                    <p className="mt-1 text-xs text-body">
                      {booking.day_name} · {booking.shift === "DAY" ? "Day" : "Night"} · {booking.event_type ?? "Event not decided"}
                    </p>
                    <p className="mt-1 text-[11px] text-mute">{booking.booking_number ?? "Booking details"}</p>
                    {effectiveStatus === "HOLD" && booking.hold_expires_at ? (
                      <p className="mt-1 text-[11px] text-mute">Hold expires {new Date(booking.hold_expires_at).toLocaleString()}</p>
                    ) : null}
                  </div>
                  <Link href={`/bookings/${booking.id}`} className="mt-3 inline-flex min-h-9 items-center text-xs font-semibold text-primary hover:underline">
                    View booking details
                  </Link>
                  {admin ? (
                    <div className="mt-3">
                      <BookingActions bookingId={booking.id} status={effectiveStatus} admin={admin} />
                    </div>
                  ) : null}
                </article>
              );
            })}
          </div>

          <div className="hidden overflow-hidden rounded-xl border border-hairline bg-canvas sm:block">
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="bg-surface-soft text-xs font-medium text-mute">
                  <tr>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Event date</th>
                    <th className="px-4 py-3">Shift</th>
                    <th className="px-4 py-3">Event</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Booking</th>
                    {admin ? <th className="px-4 py-3">Actions</th> : null}
                  </tr>
                </thead>
                <tbody>
                  {bookings.map((booking) => {
                    const customer = getCustomer(booking);
                    const effectiveStatus = getEffectiveBookingStatus(booking.status, booking.hold_expires_at, now.getTime());
                    return (
                      <tr key={booking.id} className="border-t border-hairline-soft hover:bg-surface-soft">
                        <td className="px-4 py-3">
                          <Link href={`/bookings/${booking.id}`} className="font-semibold text-ink hover:text-primary">
                            {customer?.full_name ?? "Customer"}
                          </Link>
                          <p className="mt-0.5 text-xs text-mute">{customer?.phone ?? "No phone number"}</p>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-body">{formatBookingDate(booking.booking_date)}</td>
                        <td className="px-4 py-3 text-body">{booking.shift === "DAY" ? "Day" : "Night"}</td>
                        <td className="px-4 py-3 text-body">{booking.event_type ?? <span className="text-mute">Not decided</span>}</td>
                        <td className="px-4 py-3"><StatusBadge status={effectiveStatus} /></td>
                        <td className="px-4 py-3">
                          <span className="font-medium text-body">{booking.booking_number ?? "—"}</span>
                          {effectiveStatus === "HOLD" && booking.hold_expires_at ? (
                            <p className="mt-1 whitespace-nowrap text-[11px] text-mute">Expires {new Date(booking.hold_expires_at).toLocaleString()}</p>
                          ) : null}
                        </td>
                        {admin ? (
                          <td className="px-4 py-3"><BookingActions bookingId={booking.id} status={effectiveStatus} admin={admin} /></td>
                        ) : null}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
