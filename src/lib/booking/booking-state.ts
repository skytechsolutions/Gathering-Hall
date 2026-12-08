import type { BookingStatus } from "@/lib/auth/permissions";

export function isValidBookingDate(date: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const parsed = new Date(`${date}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
}

export function isBookingShift(shift: string): shift is "DAY" | "NIGHT" {
  return shift === "DAY" || shift === "NIGHT";
}

export function getEffectiveBookingStatus(
  status: BookingStatus,
  holdExpiresAt: string | null,
  now = Date.now(),
): BookingStatus {
  if (status === "HOLD" && holdExpiresAt && Date.parse(holdExpiresAt) <= now) {
    return "EXPIRED";
  }
  return status;
}

export function getBookingStatusLabel(status: BookingStatus) {
  const labels: Record<BookingStatus, string> = {
    HOLD: "Hold",
    CONFIRMED: "Confirmed",
    COMPLETED: "Completed",
    CANCELLED: "Cancelled",
    REJECTED: "Rejected",
    EXPIRED: "Expired",
  };
  return labels[status];
}

export function getBookingStatusStyle(status: BookingStatus) {
  const styles: Record<BookingStatus, string> = {
    HOLD: "bg-accent-blue/10 text-accent-blue",
    CONFIRMED: "bg-success-pale text-success-deep",
    COMPLETED: "bg-secondary-bg text-body",
    CANCELLED: "bg-error/10 text-error",
    REJECTED: "bg-error/10 text-error",
    EXPIRED: "bg-secondary-bg text-mute",
  };
  return styles[status];
}
