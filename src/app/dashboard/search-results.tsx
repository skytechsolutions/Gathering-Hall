import Link from "next/link";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getBookingStatusLabel, getBookingStatusStyle, getEffectiveBookingStatus } from "@/lib/booking/booking-state";

export async function SearchResults({ date, name, phone }: { date?: string; name?: string; phone?: string }) {
  const supabase = await createSupabaseServerClient();

  const needsCustomerFilter = Boolean(name || phone);
  const now = new Date().getTime();
  let query = supabase
    .from("bookings")
    .select(
      needsCustomerFilter
        ? "id, booking_number, booking_date, day_name, shift, event_type, status, hold_expires_at, guest_count, customers!inner(full_name, phone)"
        : "id, booking_number, booking_date, day_name, shift, event_type, status, hold_expires_at, guest_count, customers(full_name, phone)",
    )
    .order("booking_date", { ascending: true });

  if (date) query = query.eq("booking_date", date);
  if (name) query = query.ilike("customers.full_name", `%${name}%`);
  if (phone) query = query.ilike("customers.phone", `%${phone}%`);

  const { data: bookings, error } = await query;
  if (error) throw new Error(`Could not search bookings: ${error.message}`);

  const results = (bookings ?? []).map((booking) => ({
    ...booking,
    effectiveStatus: getEffectiveBookingStatus(booking.status, booking.hold_expires_at, now),
  }));

  return (
    <div className="overflow-hidden rounded-xl border border-hairline bg-canvas">
      <div className="space-y-3 p-3 sm:hidden">
        {results.map((booking) => {
          const customer = Array.isArray(booking.customers) ? booking.customers[0] : booking.customers;
          return (
            <Link
              key={booking.id}
              href={`/bookings/${booking.id}`}
              className="block rounded-xl border border-hairline-soft p-4 transition hover:bg-surface-soft"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-semibold text-ink">{customer?.full_name ?? "Customer"}</p>
                  <p className="mt-0.5 truncate text-xs text-mute">{booking.booking_number ?? "Booking details"}{customer?.phone ? ` · ${customer.phone}` : ""}</p>
                </div>
                <span className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-semibold ${getBookingStatusStyle(booking.effectiveStatus)}`}>
                  {getBookingStatusLabel(booking.effectiveStatus)}
                </span>
              </div>
              <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs text-body">
                <span>{booking.booking_date}</span>
                <span>{booking.day_name}</span>
                <span>{booking.shift}</span>
                <span>{booking.event_type ?? "Event not decided"}</span>
              </div>
            </Link>
          );
        })}
        {results.length === 0 ? (
          <p className="px-3 py-6 text-center text-sm text-mute">No bookings match this search.</p>
        ) : null}
      </div>
      <div className="hidden overflow-x-auto sm:block">
        <table className="min-w-full text-left text-sm">
          <thead className="bg-surface-card text-body">
            <tr>
              <th className="px-4 py-3 font-semibold">Booking #</th>
              <th className="px-4 py-3 font-semibold">Customer</th>
              <th className="px-4 py-3 font-semibold">Date</th>
              <th className="px-4 py-3 font-semibold">Day</th>
              <th className="px-4 py-3 font-semibold">Shift</th>
              <th className="px-4 py-3 font-semibold">Event</th>
              <th className="px-4 py-3 font-semibold">Status</th>
            </tr>
          </thead>
          <tbody>
            {results.map((booking) => {
              const customer = Array.isArray(booking.customers) ? booking.customers[0] : booking.customers;
              return (
                <tr key={booking.id} className="border-t border-hairline-soft">
                  <td className="px-4 py-3 font-medium text-ink">
                    <Link href={`/bookings/${booking.id}`} className="hover:text-primary hover:underline">{booking.booking_number}</Link>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-ink">{customer?.full_name}</p>
                    <p className="text-xs text-mute">{customer?.phone}</p>
                  </td>
                  <td className="px-4 py-3 text-body">{booking.booking_date}</td>
                  <td className="px-4 py-3 text-body">{booking.day_name}</td>
                  <td className="px-4 py-3 text-body">{booking.shift}</td>
                  <td className="px-4 py-3 text-body">{booking.event_type ?? <span className="text-mute">—</span>}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2 py-1 text-[10px] font-semibold ${getBookingStatusStyle(booking.effectiveStatus)}`}>
                      {getBookingStatusLabel(booking.effectiveStatus)}
                    </span>
                  </td>
                </tr>
              );
            })}
            {results.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-6 text-center text-sm text-mute">No bookings match this search.</td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
