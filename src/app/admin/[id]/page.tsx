import Link from "next/link";
import { notFound } from "next/navigation";
import { ActivityEntry } from "@/components/activity-entry";
import { requireRole } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { ResetPasswordButton } from "../reset-password-button";
import { setStaffActiveAction } from "@/lib/admin/actions";
import { PageHeader } from "@/components/ui/page-header";

type Props = {
  params: Promise<{ id: string }>;
};

export default async function StaffProfilePage({ params }: Props) {
  await requireRole(["ADMIN"]);
  const { id } = await params;
  const supabase = await createSupabaseServerClient();
  const [{ data: account, error: accountError }, { data: activity, error: activityError }] = await Promise.all([
    supabase
      .from("users")
      .select("id, full_name, email, username, phone, role, is_active, created_at")
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("activity_logs")
      .select("id, action, actor_name, details, created_at, booking_id, bookings(booking_number, booking_date)")
      .eq("user_id", id)
      .order("created_at", { ascending: false })
      .limit(20),
  ]);

  if (accountError) throw new Error(`Could not load account: ${accountError.message}`);
  if (activityError) throw new Error(`Could not load staff activity: ${activityError.message}`);
  if (!account) notFound();

  const bookingTotal = (activity ?? []).filter((item) => item.action.startsWith("BOOKING_")).length;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        eyebrow={account.role === "STAFF" ? "Staff profile" : "Admin profile"}
        title={account.full_name}
        description={account.email}
        actions={(
          <>
          <span className={`inline-flex w-fit rounded-full px-3 py-1.5 text-xs font-semibold ${account.is_active ? "bg-success-pale text-success-deep" : "bg-secondary-bg text-mute"}`}>
            {account.is_active ? "Active" : "Deactivated"}
          </span>
            <Link href="/admin" className="inline-flex min-h-9 items-center rounded-lg border border-hairline px-3 py-2 text-xs font-semibold text-body hover:bg-surface-card">
              All accounts
            </Link>
          </>
        )}
      />

      <section className="rounded-xl border border-hairline bg-canvas p-4 sm:p-5">
        <h2 className="text-sm font-semibold text-ink">Account details</h2>
        <dl className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg bg-surface-soft p-4">
            <dt className="text-xs font-medium text-mute">Role</dt>
            <dd className="mt-1 text-sm font-medium text-ink">{account.role === "ADMIN" ? "Admin" : "Staff"}</dd>
          </div>
          {account.username ? (
            <div className="rounded-lg bg-surface-soft p-4">
              <dt className="text-xs font-medium text-mute">Username</dt>
              <dd className="mt-1 text-sm font-medium text-ink">@{account.username}</dd>
            </div>
          ) : null}
          <div className="rounded-lg bg-surface-soft p-4">
            <dt className="text-xs font-medium text-mute">Phone</dt>
            <dd className="mt-1 text-sm font-medium text-ink">{account.phone ?? "—"}</dd>
          </div>
          <div className="rounded-lg bg-surface-soft p-4">
            <dt className="text-xs font-medium text-mute">Account created</dt>
            <dd className="mt-1 text-sm font-medium text-ink">{new Date(account.created_at).toLocaleDateString()}</dd>
          </div>
          <div className="rounded-lg bg-surface-soft p-4">
            <dt className="text-xs font-medium text-mute">Recent booking actions</dt>
            <dd className="mt-1 text-sm font-medium text-ink">{bookingTotal}</dd>
          </div>
        </dl>
        {account.role === "STAFF" ? (
          <div className="mt-5 flex flex-wrap gap-2 border-t border-hairline-soft pt-4">
            <Link href={`/admin/${account.id}/edit`} className="inline-flex min-h-9 items-center rounded-lg border border-hairline px-3 py-2 text-xs font-semibold text-body hover:bg-surface-card">
              Edit details
            </Link>
            <form action={setStaffActiveAction.bind(null, account.id, !account.is_active)}>
              <button type="submit" className="min-h-9 rounded-lg border border-hairline px-3 py-2 text-xs font-semibold text-body hover:bg-surface-card">
                {account.is_active ? "Deactivate account" : "Activate account"}
              </button>
            </form>
            <ResetPasswordButton userId={account.id} />
          </div>
        ) : null}
      </section>

      <section className="rounded-xl border border-hairline bg-canvas p-4 sm:p-5">
        <div>
          <h2 className="text-sm font-semibold text-ink">Recent activity</h2>
          <p className="mt-1 text-sm text-mute">Latest recorded actions for this account.</p>
        </div>
        {account.role === "STAFF" ? (
          <Link href={`/activity?staff=${account.id}`} className="mt-3 inline-flex text-sm font-semibold text-primary hover:underline">
            View full activity history →
          </Link>
        ) : null}
        {(activity ?? []).length === 0 ? (
          <p className="mt-4 text-sm text-mute">No activity recorded yet.</p>
        ) : (
          <ul className="mt-4 divide-y divide-hairline-soft">
            {(activity ?? []).map((item) => {
              const booking = Array.isArray(item.bookings) ? item.bookings[0] : item.bookings;
              return (
                <ActivityEntry
                  key={item.id}
                  action={item.action}
                  actorName={item.actor_name}
                  bookingId={item.booking_id}
                  bookingNumber={booking?.booking_number ?? null}
                  bookingDate={booking?.booking_date ?? null}
                  details={item.details}
                  timestamp={item.created_at}
                />
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
