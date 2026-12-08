import { notFound } from "next/navigation";
import { CustomerForm, type CustomerFormValues } from "../../customer-form";
import { requireRole } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/ui/page-header";

type Props = {
  params: Promise<{ id: string }>;
};

export default async function EditCustomerPage({ params }: Props) {
  await requireRole(["ADMIN"]);
  const { id } = await params;
  const supabase = await createSupabaseServerClient();
  const { data: customer, error } = await supabase
    .from("customers")
    .select("id, full_name, phone, whatsapp_number, address, reference_name, reference_phone, notes")
    .eq("id", id)
    .maybeSingle();

  if (error) {
    throw new Error(`Could not load customer: ${error.message}`);
  }
  if (!customer) {
    notFound();
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageHeader
        eyebrow="Customer details"
        title={`Edit ${customer.full_name}`}
        description="Update contact information, address, and notes."
        actions={(
          <a
            href={`/customers/${customer.id}`}
            className="inline-flex min-h-10 items-center justify-center rounded-lg border border-hairline px-4 py-2 text-sm font-semibold text-ink hover:bg-surface-card"
          >
            Back to profile
          </a>
        )}
      />
      <CustomerForm customer={customer as CustomerFormValues} />
    </div>
  );
}
