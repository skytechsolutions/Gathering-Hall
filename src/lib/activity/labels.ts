import type { BookingStatus } from "@/lib/auth/permissions";

const actionLabels: Record<string, string> = {
  BOOKING_CREATED: "Booking created",
  BOOKING_HOLD_CREATED: "Hold created",
  BOOKING_CONFIRMED: "Booking confirmed",
  BOOKING_CANCELLED: "Booking cancelled",
  BOOKING_HOLD_EXPIRED: "Hold expired",
  BOOKING_HOLD_EXTENDED: "Hold extended",
  BOOKING_EDITED: "Booking edited",
  BOOKING_UPDATED: "Booking edited",
  BOOKING_REJECTED: "Booking rejected",
  BOOKING_COMPLETED: "Booking completed",
  BOOKING_DELETED: "Booking deleted",
  BOOKING_STATUS_CHANGED: "Booking status changed",
  STAFF_CREATED: "Staff account created",
  STAFF_PASSWORD_RESET: "Staff password reset",
  STAFF_REACTIVATED: "Staff account reactivated",
  STAFF_DEACTIVATED: "Staff account deactivated",
  STAFF_DETAILS_UPDATED: "Staff details updated",
  ADMIN_CREATED: "Admin account created",
  USER_DELETED: "User account deleted",
};

const fieldLabels: Record<string, string> = {
  customer: "Customer",
  bookingDate: "Event date",
  holdExpiresAt: "Hold expiry",
  shift: "Shift",
  eventType: "Event type",
  status: "Status",
  guestCount: "Guest count",
  maleWaiterRequired: "Male waiters required",
  maleWaiterQuantity: "Male waiter quantity",
  femaleWaiterRequired: "Female waiters required",
  femaleWaiterQuantity: "Female waiter quantity",
  djRequired: "DJ required",
  stageRequired: "Stage required",
  notes: "Notes",
};

export function activityActionLabel(action: string, details?: unknown): string {
  if (action === "BOOKING_CREATED" && isRecord(details)) {
    if (details.status === "HOLD") return "Hold created";
    if (details.status === "CONFIRMED") return "Booking confirmed";
  }
  return actionLabels[action] ?? action.toLowerCase().replaceAll("_", " ");
}

export function activityStatusLabel(status: BookingStatus): string {
  return status.charAt(0) + status.slice(1).toLowerCase();
}

export function activityFieldLabel(field: string): string | null {
  return fieldLabels[field] ?? null;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
