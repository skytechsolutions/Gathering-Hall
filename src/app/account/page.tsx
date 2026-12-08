import Link from "next/link";
import { requireRole } from "@/lib/auth/session";
import { isAdmin } from "@/lib/auth/permissions";
import { signOutAction } from "@/lib/auth/actions";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { ChangePasswordForm } from "./change-password-form";

export default async function AccountPage() {
  const user = await requireRole(["ADMIN", "STAFF"]);
  const admin = isAdmin(user.role);

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <PageHeader
        eyebrow="Account"
        title={user.fullName}
        description={admin ? user.email : user.username ? `@${user.username}` : undefined}
        actions={(
          <span className="inline-flex min-h-7 items-center rounded-full bg-surface-card px-2.5 text-xs font-semibold text-body">
            {admin ? "Admin" : "Staff"}
          </span>
        )}
      />

      <section>
        <h2 className="text-sm font-semibold text-ink">Account settings</h2>
        <div className="mt-3 overflow-hidden rounded-xl border border-hairline bg-canvas">
          <form action={signOutAction}>
            <Button
              type="submit"
              variant="danger"
              className="w-full justify-between rounded-none px-4 text-left"
            >
              Sign out
              <span aria-hidden="true">→</span>
            </Button>
          </form>
        </div>
      </section>

      <section className="md:hidden">
        <h2 className="text-sm font-semibold text-ink">Quick links</h2>
        <div className="mt-3 divide-y divide-hairline rounded-xl border border-hairline bg-canvas">
          <Link
            href="/dashboard/upcoming"
            className="flex min-h-12 items-center justify-between px-4 text-sm font-medium text-ink transition hover:bg-surface-soft"
          >
            Upcoming events
            <span className="text-mute">→</span>
          </Link>
          {admin ? (
            <>
              <Link
                href="/activity"
                className="flex min-h-12 items-center justify-between px-4 text-sm font-medium text-ink transition hover:bg-surface-soft"
              >
                Activity log
                <span className="text-mute">→</span>
              </Link>
              <Link
                href="/admin"
                className="flex min-h-12 items-center justify-between px-4 text-sm font-medium text-ink transition hover:bg-surface-soft"
              >
                Staff management
                <span className="text-mute">→</span>
              </Link>
              <Link
                href="/reports"
                className="flex min-h-12 items-center justify-between px-4 text-sm font-medium text-ink transition hover:bg-surface-soft"
              >
                Reports
                <span className="text-mute">→</span>
              </Link>
            </>
          ) : null}
        </div>
      </section>

      <ChangePasswordForm />
    </div>
  );
}
