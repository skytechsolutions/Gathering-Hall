import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { StaffDetailsForm } from "../../staff-details-form";
import { PageHeader } from "@/components/ui/page-header";

type Props = {
  params: Promise<{ id: string }>;
};

export default async function EditStaffPage({ params }: Props) {
  await requireRole(["ADMIN"]);
  const { id } = await params;
  const supabase = await createSupabaseServerClient();
  const { data: staff, error } = await supabase
    .from("users")
    .select("id, full_name, phone, role")
    .eq("id", id)
    .maybeSingle();

  if (error) throw new Error(`Could not load staff account: ${error.message}`);
  if (!staff || staff.role !== "STAFF") notFound();

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <PageHeader
        eyebrow="Staff account"
        title={`Edit ${staff.full_name}`}
        description="Update staff contact details. Role and sign-in name remain unchanged."
        actions={(
          <a
            href={`/admin/${staff.id}`}
            className="inline-flex min-h-10 items-center justify-center rounded-lg border border-hairline px-4 py-2 text-sm font-semibold text-ink hover:bg-surface-card"
          >
            Back to profile
          </a>
        )}
      />
      <StaffDetailsForm userId={staff.id} fullName={staff.full_name} phone={staff.phone} />
    </div>
  );
}
