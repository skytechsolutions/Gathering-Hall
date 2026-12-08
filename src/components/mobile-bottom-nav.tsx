"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

function HomeIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
      <path d="M3 11.5 12 4l9 7.5" />
      <path d="M5 10v9a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1v-9" />
    </svg>
  );
}

function BookingsIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
      <path d="M8 6h12M8 12h12M8 18h12" />
      <circle cx="4" cy="6" r="1" fill="currentColor" stroke="none" />
      <circle cx="4" cy="12" r="1" fill="currentColor" stroke="none" />
      <circle cx="4" cy="18" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

function CustomersIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20c0-3.6 2.9-6.5 6.5-6.5s6.5 2.9 6.5 6.5M16 4.8a3.5 3.5 0 0 1 0 6.4M17 14a6 6 0 0 1 4.5 5.8" />
    </svg>
  );
}

function AccountIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
      <circle cx="12" cy="8" r="3.5" />
      <path d="M4.5 20a7.5 7.5 0 0 1 15 0" />
    </svg>
  );
}

const tabClass = (active: boolean) => `flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-lg py-1.5 text-[11px] font-semibold ${active ? "text-primary" : "text-mute"}`;

export function MobileBottomNav() {
  const pathname = usePathname();
  const homeActive = pathname === "/dashboard" || pathname.startsWith("/dashboard/");
  const bookingsActive = pathname === "/bookings" || pathname.startsWith("/bookings/");
  const customersActive = pathname === "/customers" || pathname.startsWith("/customers/");
  const accountActive = pathname === "/account";

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-hairline bg-canvas sm:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
    >
      <div className="flex items-end justify-between gap-1 px-3 pb-2 pt-2">
        <Link href="/dashboard" aria-current={homeActive ? "page" : undefined} className={tabClass(homeActive)}>
          <HomeIcon />
          Home
        </Link>

        <Link href="/bookings" aria-current={bookingsActive ? "page" : undefined} className={tabClass(bookingsActive)}>
          <BookingsIcon />
          Bookings
        </Link>

        <Link
          href="/bookings/new"
          aria-label="Create a booking"
          title="Create a booking"
          aria-current={pathname === "/bookings/new" ? "page" : undefined}
          className="flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 py-0.5 text-[11px] font-semibold text-primary"
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-primary text-white shadow-md transition hover:bg-primary-pressed active:scale-95">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" className="h-6 w-6" aria-hidden="true">
              <path d="M12 5v14M5 12h14" />
            </svg>
          </span>
          Add
        </Link>

        <Link href="/customers" aria-current={customersActive ? "page" : undefined} className={tabClass(customersActive)}>
          <CustomersIcon />
          Customers
        </Link>

        <Link href="/account" aria-current={accountActive ? "page" : undefined} className={tabClass(accountActive)}>
          <AccountIcon />
          Account
        </Link>
      </div>
    </nav>
  );
}
