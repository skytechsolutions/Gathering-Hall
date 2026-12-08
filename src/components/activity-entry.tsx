import Link from "next/link";
import { activityActionLabel, activityFieldLabel, activityStatusLabel, isRecord } from "@/lib/activity/labels";
import type { BookingStatus } from "@/lib/auth/permissions";

type Props = {
  action: string;
  actorName: string | null;
  bookingId: string | null;
  bookingNumber: string | null;
  bookingDate: string | null;
  details: unknown;
  timestamp: string;
  showChanges?: boolean;
};

function displayValue(value: unknown, field: string): string {
  if (value === null || value === undefined || value === "") return "—";
  if (field === "status" && typeof value === "string") return activityStatusLabel(value as BookingStatus);
  if (field === "bookingDate" && typeof value === "string") {
    return new Intl.DateTimeFormat("en-US", { year: "numeric", month: "short", day: "numeric" })
      .format(new Date(`${value}T00:00:00`));
  }
  if (field === "holdExpiresAt" && typeof value === "string") return new Date(value).toLocaleString();
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

function Changes({ details }: { details: unknown }) {
  if (!isRecord(details)) {
    return <p className="mt-1 text-xs text-mute">Previous and updated values are not available for this older history entry.</p>;
  }
  const previous = details.previous;
  const updated = details.updated;
  if (!isRecord(previous) || !isRecord(updated)) {
    return <p className="mt-1 text-xs text-mute">Previous and updated values are not available for this older history entry.</p>;
  }

  const changes = Object.keys(updated)
    .filter((key) => activityFieldLabel(key) && JSON.stringify(previous[key]) !== JSON.stringify(updated[key]))
    .map((key) => ({
      field: activityFieldLabel(key) as string,
      previous: previous[key],
      updated: updated[key],
      key,
    }));

  if (changes.length === 0) return null;

  return (
    <dl className="mt-3 grid gap-2 sm:grid-cols-2">
      {changes.map((change) => (
        <div key={change.key} className="min-w-0 rounded-lg bg-surface-soft px-3 py-2">
          <dt className="text-[11px] font-semibold text-mute">{change.field}</dt>
          <dd className="mt-1 break-words text-xs text-body">
            <span className="text-mute">{displayValue(change.previous, change.key)}</span>
            <span className="mx-1.5 text-mute" aria-hidden="true">→</span>
            <span className="font-semibold text-ink">{displayValue(change.updated, change.key)}</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function ActivityEntry({
  action,
  actorName,
  bookingId,
  bookingNumber,
  bookingDate,
  details,
  timestamp,
  showChanges = true,
}: Props) {
  const fallbackBooking = isRecord(details) && typeof details.bookingNumber === "string" ? details.bookingNumber : null;
  const number = bookingNumber ?? fallbackBooking;
  const label = activityActionLabel(action, details);
  const isBookingHistory = action.startsWith("BOOKING_");

  return (
    <li className="min-w-0 py-4 first:pt-0 last:pb-0">
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-ink">{label}</p>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-mute">
            {actorName ? <span>{actorName}</span> : <span>System</span>}
            {number ? (
              <>
                <span aria-hidden="true">·</span>
                {bookingId ? (
                  <Link href={`/bookings/${bookingId}`} className="font-semibold text-primary hover:underline">{number}</Link>
                ) : <span>{number}</span>}
              </>
            ) : null}
            {bookingDate ? <span>· Event {new Intl.DateTimeFormat("en-US", { dateStyle: "medium" }).format(new Date(`${bookingDate}T00:00:00`))}</span> : null}
          </div>
        </div>
        <time dateTime={timestamp} className="shrink-0 text-xs text-mute">{new Date(timestamp).toLocaleString()}</time>
      </div>
      {showChanges && isBookingHistory ? <Changes details={details} /> : null}
    </li>
  );
}
