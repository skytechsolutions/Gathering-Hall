import { requireRole } from "@/lib/auth/session";
import { PageHeader } from "@/components/ui/page-header";
import { BookingCalendar } from "@/components/booking-calendar";
import { UpcomingEvents } from "../upcoming-events";

type Props = {
  searchParams: Promise<{ year?: string; month?: string }>;
};

export default async function UpcomingPage({ searchParams }: Props) {
  await requireRole(["ADMIN", "STAFF"]);
  const params = await searchParams;
  const today = new Date();
  const requestedYear = Number(params.year);
  const requestedMonth = Number(params.month);
  const year = Number.isInteger(requestedYear) && requestedYear >= 2000 && requestedYear <= 2100
    ? requestedYear
    : today.getFullYear();
  const month = Number.isInteger(requestedMonth) && requestedMonth >= 1 && requestedMonth <= 12
    ? requestedMonth
    : today.getMonth() + 1;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Schedule"
        title="Upcoming events"
        description="Confirmed bookings and active holds for the next 30 days."
      />
      <UpcomingEvents />
      <section className="space-y-3">
        <div>
          <h2 className="text-sm font-semibold text-ink">Availability calendar</h2>
          <p className="mt-1 text-sm text-mute">See which Day and Night slots are held or confirmed.</p>
        </div>
        <BookingCalendar year={year} month={month} />
      </section>
    </div>
  );
}
