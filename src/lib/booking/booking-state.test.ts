import { describe, expect, it } from "vitest";
import {
  getBookingStatusLabel,
  getEffectiveBookingStatus,
  isBookingShift,
  isValidBookingDate,
} from "@/lib/booking/booking-state";

describe("booking state", () => {
  const now = Date.parse("2026-11-06T12:00:00.000Z");

  it("treats holds as expired at their expiration time", () => {
    expect(getEffectiveBookingStatus("HOLD", "2026-11-06T11:59:59.000Z", now)).toBe("EXPIRED");
    expect(getEffectiveBookingStatus("HOLD", "2026-11-06T12:00:01.000Z", now)).toBe("HOLD");
  });

  it("does not expire bookings that are no longer holds", () => {
    expect(getEffectiveBookingStatus("CONFIRMED", "2026-11-06T11:00:00.000Z", now)).toBe("CONFIRMED");
    expect(getBookingStatusLabel("EXPIRED")).toBe("Expired");
  });

  it("validates calendar dates and booking shifts", () => {
    expect(isValidBookingDate("2026-11-06")).toBe(true);
    expect(isValidBookingDate("2026-02-31")).toBe(false);
    expect(isValidBookingDate("invalid")).toBe(false);
    expect(isBookingShift("DAY")).toBe(true);
    expect(isBookingShift("NIGHT")).toBe(true);
    expect(isBookingShift("EVENING")).toBe(false);
  });
});
