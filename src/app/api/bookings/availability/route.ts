import { getSlotAvailability } from "@/lib/booking/availability";
import { isBookingShift, isValidBookingDate } from "@/lib/booking/booking-state";
import { requireRole } from "@/lib/auth/session";

export async function GET(request: Request) {
  await requireRole(["ADMIN", "STAFF"]);

  const { searchParams } = new URL(request.url);
  const date = searchParams.get("date") ?? "";
  const shift = searchParams.get("shift") ?? "";
  const excludeBookingId = searchParams.get("excludeBookingId") ?? undefined;

  if (!isValidBookingDate(date)) {
    return Response.json({ error: "Choose a valid date." }, { status: 400 });
  }
  if (!isBookingShift(shift)) {
    return Response.json({ error: "Choose a valid shift." }, { status: 400 });
  }
  if (excludeBookingId && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(excludeBookingId)) {
    return Response.json({ error: "Invalid booking." }, { status: 400 });
  }

  const availability = await getSlotAvailability(date, shift, excludeBookingId);
  return Response.json(availability);
}
