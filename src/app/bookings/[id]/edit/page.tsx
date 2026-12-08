import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/ui/page-header";
import { EditBookingForm } from "./edit-booking-form";

type Props = {
  params: Promise<{ id: string }>;
};

export default async function EditBookingPage({ params }: Props) {
  await requireRole(["ADMIN"]);
  const { id } = await params;
  const supabase = await createSupabaseServerClient();

  const [{ data: booking, error: bookingError }, { data: customers, error: customersError }] = await Promise.all([
    supabase
      .from("bookings")
      .select(
        "id, customer_id, booking_date, shift, event_type, status, guest_count, male_waiter_required, male_waiter_quantity, female_waiter_required, female_waiter_quantity, dj_required, stage_required, notes, booking_number",
      )
      .eq("id", id)
      .single(),
    supabase.from("customers").select("id, full_name, phone, whatsapp_number, address").order("full_name", { ascending: true }),
  ]);

  if (bookingError) {
    if (bookingError.code === "PGRST116") {
      notFound();
    }
    throw new Error(`Could not load booking: ${bookingError.message}`);
  }
  if (customersError) {
    throw new Error(`Could not load customers: ${customersError.message}`);
  }

  if (!booking) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Bookings"
        title={`Edit booking ${booking.booking_number ?? ""}`.trim()}
        description="Change the date, shift, or event details. To confirm, reject, cancel, or delete this booking, use the actions on the Bookings page."
      />

      <EditBookingForm booking={booking} customers={customers ?? []} />
    </div>
  );
}
