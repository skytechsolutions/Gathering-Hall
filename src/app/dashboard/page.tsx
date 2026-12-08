import Link from "next/link";
import { requireRole } from "@/lib/auth/session";
import { PageHeader } from "@/components/ui/page-header";
import { DashboardOverview } from "./dashboard-overview";
import { BookingSearch } from "./booking-search";
import { SearchResults } from "./search-results";
import { DateAvailability } from "./date-availability";

type Props = {
  searchParams: Promise<{ date?: string; name?: string; phone?: string }>;
};

export default async function DashboardPage({ searchParams }: Props) {
  const params = await searchParams;
  const user = await requireRole(["ADMIN", "STAFF"]);

  const hasSearch = Boolean(params.date || params.name || params.phone);
  const now = new Date();

  const dateLabel = now.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={dateLabel}
        title="Dashboard"
        description="Your events, booking holds, and latest activity."
        actions={(
          <Link
            href="/bookings/new"
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white transition hover:bg-primary-pressed"
          >
            <span aria-hidden="true" className="text-lg leading-none">+</span>
            New booking
          </Link>
        )}
      />

      <DashboardOverview user={user} />

      {params.date ? <DateAvailability date={params.date} /> : null}

      {hasSearch ? <SearchResults date={params.date} name={params.name} phone={params.phone} /> : null}

      <details id="booking-search" className="scroll-mt-6 rounded-xl border border-hairline bg-canvas">
        <summary className="cursor-pointer list-none px-4 py-3 text-sm font-semibold text-ink marker:hidden">
          Find a booking
          <span className="ml-2 text-xs font-normal text-mute">Search by date, customer, or phone</span>
        </summary>
        <div className="border-t border-hairline p-4">
        <BookingSearch date={params.date} name={params.name} phone={params.phone} />
        </div>
      </details>
    </div>
  );
}
