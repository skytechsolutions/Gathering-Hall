"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const workspaceItems = [
  { href: "/dashboard", label: "Dashboard", icon: "dashboard" },
  { href: "/bookings", label: "Bookings", icon: "bookings" },
  { href: "/customers", label: "Customers", icon: "customers" },
];

const administrationItems = [
  { href: "/activity", label: "Activity log", icon: "activity" },
  { href: "/reports", label: "Reports", icon: "reports" },
  { href: "/admin", label: "Staff management", icon: "staff" },
];

function NavIcon({ name }: { name: string }) {
  const paths: Record<string, React.ReactNode> = {
    dashboard: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="5" rx="1.5" /><rect x="14" y="12" width="7" height="9" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /></>,
    bookings: <><rect x="3" y="4" width="18" height="17" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></>,
    activity: <><path d="M3 12h4l3-8 4 16 3-8h4" /></>,
    customers: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c0-3.6 2.9-6.5 6.5-6.5s6.5 2.9 6.5 6.5M16 4.8a3.5 3.5 0 0 1 0 6.4M17 14a6 6 0 0 1 4.5 5.8" /></>,
    reports: <><path d="M4 20V10m8 10V4m8 16v-7" /><path d="M2 20h20" /></>,
    staff: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c0-3.6 2.9-6.5 6.5-6.5 2.2 0 4.2 1.1 5.4 2.8M17 8h5m-2.5-2.5v5" /></>,
  };

  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5 shrink-0" aria-hidden="true">
      {paths[name]}
    </svg>
  );
}

export function NavLinks({ showAdmin }: { showAdmin: boolean }) {
  const pathname = usePathname();

  function renderItem(item: { href: string; label: string; icon: string }) {
    const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
    return (
      <Link
        key={item.href}
        href={item.href}
        aria-current={active ? "page" : undefined}
        className={`flex min-h-10 items-center gap-3 rounded-lg px-3 py-2 text-sm transition ${
          active
            ? "bg-primary/10 font-semibold text-primary"
            : "font-medium text-body hover:bg-surface-card"
        }`}
      >
        <NavIcon name={item.icon} />
        {item.label}
      </Link>
    );
  }

  return (
    <div className="space-y-6">
      <section aria-labelledby="workspace-navigation">
        <h2 id="workspace-navigation" className="px-3 text-[11px] font-semibold uppercase tracking-wide text-mute">Workspace</h2>
        <div className="mt-2 space-y-1">{workspaceItems.map(renderItem)}</div>
      </section>
      {showAdmin ? (
        <section aria-labelledby="admin-navigation">
          <h2 id="admin-navigation" className="px-3 text-[11px] font-semibold uppercase tracking-wide text-mute">Administration</h2>
          <div className="mt-2 space-y-1">{administrationItems.map(renderItem)}</div>
        </section>
      ) : null}
    </div>
  );
}

export function AccountSidebarLink({ fullName, role }: { fullName: string; role: string }) {
  const pathname = usePathname();
  const active = pathname === "/account" || pathname.startsWith("/account/");

  return (
    <Link
      href="/account"
      aria-current={active ? "page" : undefined}
      className={`flex items-center justify-between gap-3 rounded-lg px-3 py-3 transition ${
        active ? "bg-primary/10" : "hover:bg-surface-card"
      }`}
    >
      <span className="min-w-0">
        <span className={`block truncate text-sm font-semibold ${active ? "text-primary" : "text-ink"}`}>{fullName}</span>
        <span className="mt-0.5 block text-xs text-mute">{role === "ADMIN" ? "Administrator" : "Staff"} · Account</span>
      </span>
      <span aria-hidden="true" className="text-sm text-mute">→</span>
    </Link>
  );
}
