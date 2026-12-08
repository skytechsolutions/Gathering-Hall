import { createSupabaseServerClient } from "@/lib/supabase/server";
import { normalizePhoneNumber } from "@/lib/customers/phone";

export type NewCustomerInput = {
  fullName: string;
  phone?: string;
  whatsappNumber?: string;
  address?: string;
  referenceName?: string;
  referencePhone?: string;
  notes?: string;
};

// Shared by the Customers page's "Add Customer" form and the New Booking
// form's inline "new customer" section, so both paths create rows the same
// way (and both go through the session-bound client, so RLS still applies).
export async function insertCustomer(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  input: NewCustomerInput,
) {
  return supabase
    .from("customers")
    .insert({
      full_name: input.fullName,
      phone: input.phone || null,
      whatsapp_number: input.whatsappNumber || null,
      address: input.address || null,
      reference_name: input.referenceName || null,
      reference_phone: input.referencePhone || null,
      notes: input.notes || null,
    })
    .select("id")
    .single();
}

export async function findCustomerByPhone(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  phone: string,
  excludeCustomerId?: string,
) {
  const normalizedPhone = normalizePhoneNumber(phone);
  if (!normalizedPhone) return null;

  let query = supabase.from("customers").select("id, phone").not("phone", "is", null);
  if (excludeCustomerId) query = query.neq("id", excludeCustomerId);

  const { data, error } = await query;
  if (error) {
    throw new Error(`Could not validate customer phone number: ${error.message}`);
  }

  return (data ?? []).find((customer) => normalizePhoneNumber(customer.phone ?? "") === normalizedPhone) ?? null;
}
