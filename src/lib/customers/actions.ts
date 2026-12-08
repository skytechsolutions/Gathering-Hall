"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth/session";
import { insertCustomer, findCustomerByPhone } from "@/lib/customers/db";
import { validatePhoneNumber } from "@/lib/customers/phone";

export type ActionState = { error: string } | { success: true } | null;

// Both roles can create customers; only Admin can edit/delete an existing
// one (enforced again at the DB via RLS on the `customers` table).
export async function createCustomerAction(_prevState: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole(["ADMIN", "STAFF"]);

  const fullName = String(formData.get("fullName") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim();
  const whatsappNumber = String(formData.get("whatsappNumber") ?? "").trim();

  if (!fullName) {
    return { error: "Customer name is required." };
  }
  if (!phone) {
    return { error: "Customer phone number is required." };
  }
  const phoneError = validatePhoneNumber(phone);
  if (phoneError) return { error: phoneError };
  const whatsappError = validatePhoneNumber(whatsappNumber);
  if (whatsappError) return { error: `WhatsApp number: ${whatsappError}` };
  const referencePhoneError = validatePhoneNumber(String(formData.get("referencePhone") ?? ""));
  if (referencePhoneError) return { error: `Reference phone: ${referencePhoneError}` };

  const supabase = await createSupabaseServerClient();
  if (await findCustomerByPhone(supabase, phone)) {
    return { error: "A customer with this phone number already exists. Search for them and reuse that record." };
  }

  const { error } = await insertCustomer(supabase, {
    fullName,
    phone,
    whatsappNumber,
    address: String(formData.get("address") ?? "").trim(),
    referenceName: String(formData.get("referenceName") ?? "").trim(),
    referencePhone: String(formData.get("referencePhone") ?? "").trim(),
    notes: String(formData.get("notes") ?? "").trim(),
  });

  if (error) {
    if (error.code === "23505") {
      return { error: "A customer with this phone number already exists. Search for them and reuse that record." };
    }
    return { error: error.message };
  }

  revalidatePath("/customers");
  revalidatePath("/bookings/new");
  return { success: true };
}

export async function updateCustomerAction(_prevState: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole(["ADMIN"]);

  const customerId = String(formData.get("customerId") ?? "");
  const fullName = String(formData.get("fullName") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim();
  const whatsappNumber = String(formData.get("whatsappNumber") ?? "").trim();

  if (!customerId || !fullName) {
    return { error: "Customer name is required." };
  }
  if (!phone) {
    return { error: "Customer phone number is required." };
  }
  const phoneError = validatePhoneNumber(phone);
  if (phoneError) return { error: phoneError };
  const whatsappError = validatePhoneNumber(whatsappNumber);
  if (whatsappError) return { error: `WhatsApp number: ${whatsappError}` };
  const referencePhoneError = validatePhoneNumber(String(formData.get("referencePhone") ?? ""));
  if (referencePhoneError) return { error: `Reference phone: ${referencePhoneError}` };

  const supabase = await createSupabaseServerClient();
  if (await findCustomerByPhone(supabase, phone, customerId)) {
    return { error: "A customer with this phone number already exists. Search for them and reuse that record." };
  }

  const { error } = await supabase
    .from("customers")
    .update({
      full_name: fullName,
      phone: phone || null,
      whatsapp_number: whatsappNumber || null,
      address: String(formData.get("address") ?? "").trim() || null,
      reference_name: String(formData.get("referenceName") ?? "").trim() || null,
      reference_phone: String(formData.get("referencePhone") ?? "").trim() || null,
      notes: String(formData.get("notes") ?? "").trim() || null,
    })
    .eq("id", customerId);

  if (error) {
    if (error.code === "23505") {
      return { error: "A customer with this phone number already exists. Search for them and reuse that record." };
    }
    return { error: error.message };
  }

  revalidatePath("/customers");
  revalidatePath(`/customers/${customerId}`);
  revalidatePath("/bookings/new");
  return { success: true };
}
