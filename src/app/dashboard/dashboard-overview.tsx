import Link from "next/link";
import type { BookingStatus, CurrentUser } from "@/lib/auth/permissions";
import { getBookingStatusLabel, getBookingStatusStyle, getEffectiveBookingStatus } from "@/lib/booking/booking-state";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { activityActionLabel } from "@/lib/activity/labels";

function localDateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function formatBookingDate(date: string) {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(new Date(`${date}T00:00:00`));
}

function formatTimestamp(timestamp: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(timestamp));
}

const cardClass = "rounded-xl border border-hairline bg-canvas p-4 sm:p-5";
const mutedClass = "text-sm text-mute";

function SectionHeading({
  title,
  description,
  href,
  linkLabel,
}: {
  title: string;
  description?: string;
  href?: string;
  linkLabel?: string;
}) {
  return (
    <div className="mb-4 flex items-start justify-between gap-3">
      <div>
        <h2 className="text-sm font-semibold text-ink">{title}</h2>
        {description ? <p className="mt-1 text-xs text-mute">{description}</p> : null}
      </div>
      {href && linkLabel ? (
        <Link href={href} className="shrink-0 text-xs font-semibold text-primary hover:underline">
          {linkLabel}
        </Link>
      ) : null}
    </div>
  );
}

function BookingList({
  bookings,
  emptyMessage,
  now,
}: {
  bookings: {
    id: string;
    booking_date: string;
    day_name: string;
    shift: string;
    event_type: string | null;
    status: BookingStatus;
    hold_expires_at: string | null;
    customers: { full_name: string } | { full_name: string }[] | null;
  }[];
  emptyMessage: string;
  now: number;
}) {
  if (bookings.length === 0) {
    return <p className={mutedClass}>{emptyMessage}</p>;
  }

  return (
    <ul className="divide-y divide-hairline-soft">
      {bookings.map((booking) => {
        const customer = Array.isArray(booking.customers) ? booking.customers[0] : booking.customers;
        const status = getEffectiveBookingStatus(booking.status, booking.hold_expires_at, now);
        return (
          <li key={booking.id} className="border-b border-hairline last:border-b-0">
            <Link href={`/bookings/${booking.id}`} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
              <div className="flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-lg bg-surface-card text-ink">
                <span className="text-[9px] font-semibold uppercase leading-none text-mute">
                  {new Date(`${booking.booking_date}T00:00:00`).toLocaleDateString("en-US", { month: "short" })}
                </span>
                <span className="mt-0.5 text-sm font-semibold leading-none">{Number(booking.booking_date.slice(8))}</span>
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-ink">{customer?.full_name ?? "Customer"}</p>
                <p className="truncate text-xs text-mute">
                  {booking.event_type ?? "Event to be decided"} · {booking.shift === "DAY" ? "Day" : "Night"}
                </p>
              </div>
              <span className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-semibold ${getBookingStatusStyle(status)}`}>
                {getBookingStatusLabel(status)}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export async function DashboardOverview({ user }: { user: CurrentUser }) {
  const supabase = await createSupabaseServerClient();
  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const monthAhead = new Date(today);
  monthAhead.setDate(monthAhead.getDate() + 30);
  const todayKey = localDateKey(today);
  const tomorrowKey = localDateKey(tomorrow);
  const monthAheadKey = localDateKey(monthAhead);
  const nowTimestamp = today.getTime();
  const nowIso = new Date(nowTimestamp).toISOString();

  const bookingSelection = "id, booking_date, day_name, shift, event_type, status, hold_expires_at, customers(full_name)";
  const [todayResult, tomorrowResult, upcomingResult, holdsResult] = await Promise.all([
    supabase
      .from("bookings")
      .select(bookingSelection)
      .eq("booking_date", todayKey)
      .in("status", ["HOLD", "CONFIRMED"])
      .order("shift", { ascending: true }),
    supabase
      .from("bookings")
      .select(bookingSelection)
      .eq("booking_date", tomorrowKey)
      .in("status", ["HOLD", "CONFIRMED"])
      .order("shift", { ascending: true }),
    supabase
      .from("bookings")
      .select(bookingSelection)
      .gt("booking_date", tomorrowKey)
      .lte("booking_date", monthAheadKey)
      .eq("status", "CONFIRMED")
      .order("booking_date", { ascending: true })
      .order("shift", { ascending: true })
      .limit(5),
    supabase
      .from("bookings")
      .select(bookingSelection)
      .gte("booking_date", todayKey)
      .gt("booking_date", tomorrowKey)
      .lte("booking_date", monthAheadKey)
      .eq("status", "HOLD")
      .gt("hold_expires_at", nowIso)
      .order("booking_date", { ascending: true })
      .order("shift", { ascending: true })
      .limit(5),
  ]);

  for (const result of [todayResult, tomorrowResult, upcomingResult, holdsResult]) {
    if (result.error) {
      throw new Error(`Could not load dashboard bookings: ${result.error.message}`);
    }
  }

  const { data: activityData, error: activityError } = await supabase
    .from("activity_logs")
    .select("id, action, details, actor_name, booking_id, created_at, bookings(booking_number)")
    .order("created_at", { ascending: false })
    .limit(6);
  if (activityError) throw new Error(`Could not load recent activity: ${activityError.message}`);

  const activityItems = (activityData ?? []).map((activity) => {
    const booking = Array.isArray(activity.bookings) ? activity.bookings[0] : activity.bookings;
    return {
      id: activity.id,
      bookingId: activity.booking_id,
      label: activityActionLabel(activity.action, activity.details),
      detail: [activity.actor_name, booking?.booking_number].filter(Boolean).join(" · "),
      timestamp: activity.created_at,
    };
  });
  const todayBookings = (todayResult.data ?? []).filter(
    (booking) => getEffectiveBookingStatus(booking.status, booking.hold_expires_at, nowTimestamp) !== "EXPIRED",
  );
  const tomorrowBookings = (tomorrowResult.data ?? []).filter(
    (booking) => getEffectiveBookingStatus(booking.status, booking.hold_expires_at, nowTimestamp) !== "EXPIRED",
  );

  return (
    <>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className={cardClass}>
          <SectionHeading title="Today" description={formatBookingDate(todayKey)} />
          <BookingList bookings={todayBookings} emptyMessage="No events scheduled for today." now={nowTimestamp} />
        </section>
        <section className={cardClass}>
          <SectionHeading title="Tomorrow" description={formatBookingDate(tomorrowKey)} />
          <BookingList bookings={tomorrowBookings} emptyMessage="No events scheduled for tomorrow." now={nowTimestamp} />
        </section>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className={cardClass}>
          <SectionHeading
            title="Upcoming bookings"
            description="Confirmed events in the next 30 days"
            href="/dashboard/upcoming"
            linkLabel="View all"
          />
          <BookingList bookings={upcomingResult.data ?? []} emptyMessage="No confirmed upcoming bookings." now={nowTimestamp} />
        </section>
        <section className={cardClass}>
          <SectionHeading
            title="Pending booking holds"
            description="Active holds after tomorrow"
            href="/bookings"
            linkLabel="View bookings"
          />
          <BookingList bookings={holdsResult.data ?? []} emptyMessage="No upcoming booking holds." now={nowTimestamp} />
        </section>
      </div>

      <section className={cardClass}>
        <SectionHeading
          title={user.role === "ADMIN" ? "Recent staff activity" : "Recent booking history"}
          description="Latest changes and status updates"
          href={user.role === "ADMIN" ? "/activity" : undefined}
          linkLabel={user.role === "ADMIN" ? "View activity log" : undefined}
        />
        {activityItems.length === 0 ? (
          <p className={mutedClass}>No recent activity.</p>
        ) : (
          <ul className="divide-y divide-hairline-soft">
            {activityItems.map((activity) => (
              <li key={activity.id} className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  {activity.bookingId ? (
                    <Link href={`/bookings/${activity.bookingId}/history`} className="text-sm font-semibold text-ink hover:text-primary">
                      {activity.label}
                    </Link>
                  ) : (
                    <p className="text-sm font-semibold text-ink">{activity.label}</p>
                  )}
                  {activity.detail ? <p className="mt-0.5 truncate text-xs text-mute">{activity.detail}</p> : null}
                </div>
                <time dateTime={activity.timestamp} className="shrink-0 text-xs text-mute">
                  {formatTimestamp(activity.timestamp)}
                </time>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
