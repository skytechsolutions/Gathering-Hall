import { describe, expect, it } from "vitest";
import { activityActionLabel, activityFieldLabel } from "./labels";

describe("activity log labels", () => {
  it("uses readable labels for booking history events", () => {
    expect(activityActionLabel("BOOKING_HOLD_CREATED")).toBe("Hold created");
    expect(activityActionLabel("BOOKING_CONFIRMED")).toBe("Booking confirmed");
    expect(activityActionLabel("BOOKING_CANCELLED")).toBe("Booking cancelled");
    expect(activityActionLabel("BOOKING_HOLD_EXPIRED")).toBe("Hold expired");
    expect(activityActionLabel("BOOKING_EDITED")).toBe("Booking edited");
  });

  it("interprets older booking creation log records", () => {
    expect(activityActionLabel("BOOKING_CREATED", { status: "HOLD" })).toBe("Hold created");
    expect(activityActionLabel("BOOKING_CREATED", { status: "CONFIRMED" })).toBe("Booking confirmed");
  });

  it("only exposes non-financial booking change fields", () => {
    expect(activityFieldLabel("bookingDate")).toBe("Event date");
    expect(activityFieldLabel("totalAmount")).toBeNull();
    expect(activityFieldLabel("paidAmount")).toBeNull();
  });
});
