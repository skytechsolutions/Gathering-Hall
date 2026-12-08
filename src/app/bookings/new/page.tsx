import Link from "next/link";
import { requireRole } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/ui/page-header";
import { BookingForm } from "./booking-form";

export default async function NewBookingPage() {
  const user = await requireRole(["ADMIN", "STAFF"]);
  const supabase = await createSupabaseServerClient();

  const { data: customers, error } = await supabase
    .from("customers")
    .select("id, full_name, phone, whatsapp_number, address")
    .order("full_name", { ascending: true });

  if (error) {
    throw new Error(`Could not load customers: ${error.message}`);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Bookings"
        title="New booking"
        description={user.role === "STAFF"
          ? "This will be created as a Hold (tentative) booking. Only an admin can confirm it."
          : "Create a tentative hold or enter full event details for a confirmed booking."}
      />

      {(customers ?? []).length === 0 ? (
        <p className="rounded-2xl border border-accent-blue/20 bg-accent-blue/5 p-4 text-sm text-accent-blue">
          No customers yet. <Link href="/customers" className="font-semibold underline">Add a customer first</Link>.
        </p>
      ) : (
        <BookingForm customers={customers ?? []} isAdmin={user.role === "ADMIN"} />
      )}
    </div>
  );
}
