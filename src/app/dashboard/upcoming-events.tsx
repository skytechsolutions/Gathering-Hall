import Link from "next/link";
import type { BookingStatus } from "@/lib/auth/permissions";
import { getBookingStatusLabel, getBookingStatusStyle, getEffectiveBookingStatus } from "@/lib/booking/booking-state";
import { createSupabaseServerClient } from "@/lib/supabase/server";

function localDateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

// Upcoming booking list paired with the availability calendar.
export async function UpcomingEvents() {
  const supabase = await createSupabaseServerClient();

  const today = new Date();
  const nowTimestamp = today.getTime();
  const monthAhead = new Date();
  monthAhead.setDate(monthAhead.getDate() + 30);
  const todayKey = localDateKey(today);
  const monthAheadKey = localDateKey(monthAhead);

  const { data: events, error } = await supabase
    .from("bookings")
    .select("id, booking_date, day_name, shift, event_type, status, hold_expires_at, customers(full_name, phone)")
    .gte("booking_date", todayKey)
    .lte("booking_date", monthAheadKey)
    .in("status", ["HOLD", "CONFIRMED"])
    .order("booking_date", { ascending: true })
    .order("shift", { ascending: true });

  if (error) throw new Error(`Could not load upcoming events: ${error.message}`);

  const activeEvents = (events ?? []).filter(
    (event) => getEffectiveBookingStatus(event.status as BookingStatus, event.hold_expires_at, nowTimestamp) !== "EXPIRED",
  );

  return (
    <div className="rounded-xl border border-hairline bg-canvas p-4 sm:p-5">
      <div className="flex items-center justify-end">
        <span className="text-xs text-mute">Next 30 days</span>
      </div>

      {activeEvents.length === 0 ? (
        <p className="mt-4 text-sm text-mute">No upcoming bookings.</p>
      ) : (
        <ul className="mt-2 divide-y divide-hairline">
          {activeEvents.map((event) => {
            const customer = Array.isArray(event.customers) ? event.customers[0] : event.customers;
            const isToday = event.booking_date === todayKey;
            const status = getEffectiveBookingStatus(event.status as BookingStatus, event.hold_expires_at, nowTimestamp);
            return (
              <li
                key={event.id}
                className={isToday ? "bg-primary/5" : ""}
              >
                <Link href={`/bookings/${event.id}`} className="flex items-center gap-3 py-3">
                  <div className={`flex h-10 w-10 flex-shrink-0 flex-col items-center justify-center rounded-lg ${isToday ? "bg-primary text-white" : "bg-surface-card text-ink"}`}>
                    <span className="text-[9px] font-semibold uppercase leading-none opacity-80">{event.day_name?.slice(0, 3)}</span>
                    <span className="text-sm font-semibold leading-tight">{event.booking_date.slice(8)}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-ink">
                      {customer?.full_name ?? "Customer"} <span className="font-normal text-mute">· {event.event_type ?? "Event to be decided"}</span>
                    </p>
                    <p className="truncate text-xs text-mute">{event.shift === "DAY" ? "Day" : "Night"} · {customer?.phone ?? "No phone number"}</p>
                  </div>
                  <span className={`flex-shrink-0 rounded-full px-2 py-1 text-[10px] font-semibold ${getBookingStatusStyle(status)}`}>
                    {getBookingStatusLabel(status)}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
