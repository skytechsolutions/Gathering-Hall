import Link from "next/link";
import {
  cancelBookingAction,
  deleteBookingAction,
  extendBookingHoldAction,
  rejectBookingAction,
} from "@/lib/booking/actions";
import type { BookingStatus } from "@/lib/auth/permissions";

type Props = {
  bookingId: string;
  status: BookingStatus;
  admin: boolean;
};

const buttonClass = "inline-flex min-h-9 items-center justify-center rounded-lg px-3 py-2 text-xs font-semibold transition";

export function BookingActions({ bookingId, status, admin }: Props) {
  if (!admin) return null;

  return (
    <div className="flex flex-wrap gap-2">
      {status === "HOLD" ? (
        <>
          <Link
            href={`/bookings/${bookingId}/confirm`}
            className={`${buttonClass} bg-success-pale text-success-deep hover:brightness-95`}
          >
            Confirm
          </Link>
          <form action={rejectBookingAction.bind(null, bookingId)}>
            <button type="submit" className={`${buttonClass} bg-error/10 text-error hover:bg-error/15`}>
              Reject
            </button>
          </form>
        </>
      ) : null}
      {status === "EXPIRED" || status === "HOLD" ? (
        <form action={extendBookingHoldAction.bind(null, bookingId)}>
          <button type="submit" className={`${buttonClass} bg-accent-blue/10 text-accent-blue hover:bg-accent-blue/15`}>
            Extend 24 hours
          </button>
        </form>
      ) : null}
      {status === "CONFIRMED" ? (
        <form action={cancelBookingAction.bind(null, bookingId)}>
          <button type="submit" className={`${buttonClass} bg-error/10 text-error hover:bg-error/15`}>
            Cancel
          </button>
        </form>
      ) : null}
      <Link
        href={`/bookings/${bookingId}/edit`}
        className={`${buttonClass} border border-hairline bg-canvas text-ink hover:bg-surface-card`}
      >
        Edit
      </Link>
      <form action={deleteBookingAction.bind(null, bookingId)}>
        <button type="submit" className={`${buttonClass} border border-hairline text-mute hover:bg-surface-card`}>
          Delete
        </button>
      </form>
    </div>
  );
}
