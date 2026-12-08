import Link from "next/link";
import { requireRole } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { UserForm } from "./user-form";
import { PageHeader } from "@/components/ui/page-header";

function StatusBadge({ active }: { active: boolean }) {
  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold ${active ? "bg-success-pale text-success-deep" : "bg-secondary-bg text-mute"}`}>
      {active ? "Active" : "Deactivated"}
    </span>
  );
}

export default async function AdminPage() {
  await requireRole(["ADMIN"]);
  const supabase = await createSupabaseServerClient();

  const { data: users, error } = await supabase
    .from("users")
    .select("id, full_name, email, username, phone, role, is_active, created_at")
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(`Could not load staff accounts: ${error.message}`);
  }

  const staffCount = (users ?? []).filter((user) => user.role === "STAFF").length;
  const activeCount = (users ?? []).filter((user) => user.role === "STAFF" && user.is_active).length;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Workspace administration"
        title="Staff management"
        description="Manage account access and review staff activity."
      />

      <details className="rounded-xl border border-hairline bg-canvas">
        <summary className="cursor-pointer list-none px-4 py-3 text-sm font-semibold text-ink marker:hidden">
          Create an account
          <span className="ml-2 text-xs font-normal text-mute">Staff sign in with a username; Admin accounts use email.</span>
        </summary>
        <div className="border-t border-hairline p-4">
          <UserForm />
        </div>
      </details>

      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-ink">Accounts</h2>
            <p className="mt-1 text-sm text-mute">
              {staffCount} {staffCount === 1 ? "staff account" : "staff accounts"} · {activeCount} active
            </p>
          </div>
        </div>

        <div className="grid gap-3 sm:hidden">
          {(users ?? []).map((account) => (
            <article key={account.id} className="rounded-xl border border-hairline bg-canvas p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <Link href={`/admin/${account.id}`} className="break-words font-semibold text-ink hover:text-primary">
                    {account.full_name}
                  </Link>
                  <p className="mt-1 break-all text-xs text-mute">{account.email}</p>
                </div>
                <StatusBadge active={account.is_active} />
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                <span className={`rounded-full px-2.5 py-1 font-semibold ${account.role === "ADMIN" ? "bg-primary/10 text-primary" : "bg-surface-card text-body"}`}>
                  {account.role === "ADMIN" ? "Admin" : "Staff"}
                </span>
                {account.username ? <span className="text-mute">@{account.username}</span> : null}
                {account.phone ? <span className="text-mute">{account.phone}</span> : null}
              </div>
              <div className="mt-3 border-t border-hairline-soft pt-3">
                <Link href={`/admin/${account.id}`} className="text-xs font-semibold text-primary hover:underline">
                  View account
                </Link>
              </div>
            </article>
          ))}
          {(users ?? []).length === 0 ? (
            <p className="rounded-xl border border-dashed border-hairline bg-canvas p-8 text-center text-sm text-mute">No accounts found.</p>
          ) : null}
        </div>

        <div className="hidden overflow-hidden rounded-xl border border-hairline bg-canvas sm:block">
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-surface-soft text-xs font-medium text-mute">
                <tr>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Email / login</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Account</th>
                </tr>
              </thead>
              <tbody>
                {(users ?? []).map((account) => (
                  <tr key={account.id} className="border-t border-hairline-soft hover:bg-surface-soft">
                    <td className="px-4 py-3">
                      <Link href={`/admin/${account.id}`} className="font-semibold text-ink hover:text-primary">{account.full_name}</Link>
                      {account.phone ? <p className="mt-0.5 text-xs text-mute">{account.phone}</p> : null}
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-body">{account.email}</p>
                      {account.username ? <p className="mt-0.5 text-xs text-mute">@{account.username}</p> : null}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${account.role === "ADMIN" ? "bg-primary/10 text-primary" : "bg-surface-card text-body"}`}>
                        {account.role === "ADMIN" ? "Admin" : "Staff"}
                      </span>
                    </td>
                    <td className="px-4 py-3"><StatusBadge active={account.is_active} /></td>
                    <td className="px-4 py-3">
                      <Link href={`/admin/${account.id}`} className="font-medium text-primary hover:underline">View</Link>
                    </td>
                  </tr>
                ))}
                {(users ?? []).length === 0 ? (
                  <tr><td colSpan={5} className="px-4 py-8 text-center text-sm text-mute">No accounts found.</td></tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
