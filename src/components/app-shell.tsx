import { getCurrentUser } from "@/lib/auth/session";
import { isAdmin } from "@/lib/auth/permissions";
import { AccountSidebarLink, NavLinks } from "@/components/nav-links";
import { MobileBottomNav } from "@/components/mobile-bottom-nav";
import { HallLogo } from "@/components/hall-logo";

export async function AppShell({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  const showAdminOnly = Boolean(user && isAdmin(user.role));

  return (
    <>
      {user ? (
        <div className="min-h-screen bg-surface-soft md:pl-60">
          <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-hairline bg-canvas md:flex">
            <div className="flex items-center gap-3 border-b border-hairline px-5 py-5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-white">
                <HallLogo className="h-[18px] w-[18px]" />
              </span>
              <div>
                <p className="text-sm font-bold text-ink">Chamkani Hall</p>
                <p className="text-xs text-mute">Booking workspace</p>
              </div>
            </div>

            <div className="flex flex-1 flex-col px-3 py-5">
              <nav aria-label="Primary navigation">
                <NavLinks showAdmin={showAdminOnly} />
              </nav>
            </div>

            <div className="border-t border-hairline p-3">
              <AccountSidebarLink fullName={user.fullName} role={user.role} />
            </div>
          </aside>

          <div className="min-h-screen">
            <header className="border-b border-hairline bg-canvas px-4 py-3 md:hidden">
              <div className="flex items-center justify-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-white">
                  <HallLogo className="h-[18px] w-[18px]" />
                </span>
                <span className="text-sm font-bold text-ink">Chamkani Gathering Hall</span>
              </div>
            </header>
            <main className="mx-auto max-w-7xl px-4 py-6 pb-[calc(6rem+env(safe-area-inset-bottom))] sm:px-6 sm:py-8 md:pb-8 lg:px-8">{children}</main>
            <MobileBottomNav />
          </div>
        </div>
      ) : (
        <>{children}</>
      )}
    </>
  );
}
