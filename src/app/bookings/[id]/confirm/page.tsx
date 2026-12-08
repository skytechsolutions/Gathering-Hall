import { notFound, redirect } from "next/navigation";
import { requireRole } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/ui/page-header";
import { ConfirmForm } from "./confirm-form";

type Props = {
  params: Promise<{ id: string }>;
};

export default async function ConfirmBookingPage({ params }: Props) {
  await requireRole(["ADMIN"]);
  const { id } = await params;
  const supabase = await createSupabaseServerClient();

  const { data: booking, error } = await supabase
    .from("bookings")
    .select(
    "id, booking_number, booking_date, day_name, shift, event_type, status, hold_expires_at, guest_count, male_waiter_required, male_waiter_quantity, female_waiter_required, female_waiter_quantity, dj_required, stage_required, notes, customers(full_name, phone)",
    )
    .eq("id", id)
    .single();

  if (error) {
    if (error.code === "PGRST116") notFound();
    throw new Error(`Could not load booking: ${error.message}`);
  }
  if (!booking) {
    notFound();
  }

  if (
    booking.status !== "HOLD" ||
    !booking.hold_expires_at ||
    new Date(booking.hold_expires_at).getTime() <= new Date().getTime()
  ) {
    redirect("/bookings");
  }

  const customer = Array.isArray(booking.customers) ? booking.customers[0] : booking.customers;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Bookings"
        title={`Confirm booking ${booking.booking_number ?? ""}`.trim()}
        description={`${customer?.full_name ?? "Customer"} · ${booking.booking_date} (${booking.day_name}) · ${booking.shift === "DAY" ? "Day" : "Night"} — fill in the event details to confirm.`}
      />

      <ConfirmForm booking={booking} />
    </div>
  );
}
