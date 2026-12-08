import Link from "next/link";
import { requireRole } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { toWhatsAppHref } from "@/lib/customers/phone";
import { PageHeader } from "@/components/ui/page-header";
import { CustomerForm } from "./customer-form";

type Props = {
  searchParams: Promise<{ name?: string; phone?: string }>;
};

const inputClass = "w-full rounded-lg border border-hairline bg-canvas px-3 py-2.5 text-sm text-ink outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/10";

export default async function CustomersPage({ searchParams }: Props) {
  await requireRole(["ADMIN", "STAFF"]);
  const params = await searchParams;
  const name = params.name?.trim() ?? "";
  const phone = params.phone?.trim() ?? "";
  const supabase = await createSupabaseServerClient();

  let query = supabase
    .from("customers")
    .select("id, full_name, phone, whatsapp_number, address, reference_name, reference_phone, notes")
    .order("created_at", { ascending: false });

  if (name) query = query.ilike("full_name", `%${name}%`);
  if (phone) query = query.ilike("phone", `%${phone}%`);

  const { data: customers, error } = await query;
  if (error) {
    throw new Error(`Could not load customers: ${error.message}`);
  }

  const hasFilters = Boolean(name || phone);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="People and contact details"
        title="Customers"
        description="Search customer records, review event history, or add a customer."
      />

      <details id="add-customer" className="scroll-mt-6 rounded-xl border border-hairline bg-canvas">
        <summary className="cursor-pointer list-none px-4 py-3 text-sm font-semibold text-ink marker:hidden">
          Add a customer
          <span className="ml-2 text-xs font-normal text-mute">Customer details are saved for reuse in future bookings.</span>
        </summary>
        <div className="border-t border-hairline p-4">
          <CustomerForm />
        </div>
      </details>

      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-ink">Customer directory</h2>
            <p className="mt-1 text-sm text-mute">{customers?.length ?? 0} {customers?.length === 1 ? "customer" : "customers"}</p>
          </div>
        </div>

        <form action="/customers" method="GET" className="grid gap-3 rounded-xl border border-hairline bg-canvas p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <div>
            <label htmlFor="name" className="mb-1.5 block text-xs font-medium text-body">Name</label>
            <input id="name" name="name" type="search" placeholder="Search customer name" defaultValue={name} className={inputClass} />
          </div>
          <div>
            <label htmlFor="phoneSearch" className="mb-1.5 block text-xs font-medium text-body">Phone number</label>
            <input id="phoneSearch" name="phone" type="search" inputMode="tel" placeholder="Search phone number" defaultValue={phone} className={inputClass} />
          </div>
          <div className="flex gap-2">
            <button type="submit" className="min-h-10 flex-1 rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-white hover:bg-charcoal sm:flex-none">
              Search
            </button>
            {hasFilters ? (
              <Link href="/customers" className="inline-flex min-h-10 items-center rounded-lg border border-hairline px-3 py-2 text-sm font-semibold text-body hover:bg-surface-card">
                Clear
              </Link>
            ) : null}
          </div>
        </form>

        {customers?.length ? (
          <>
            <div className="grid gap-3 sm:hidden">
              {customers.map((customer) => {
                const whatsappHref = toWhatsAppHref(customer.whatsapp_number ?? customer.phone ?? "");
                return (
                  <article key={customer.id} className="rounded-xl border border-hairline bg-canvas p-4">
                    <Link href={`/customers/${customer.id}`} className="block font-semibold text-ink hover:text-primary">
                      {customer.full_name}
                    </Link>
                    <p className="mt-1 text-sm text-body">{customer.phone ?? "No phone number"}</p>
                    {customer.address ? <p className="mt-1 line-clamp-2 text-xs text-mute">{customer.address}</p> : null}
                    <div className="mt-3 flex flex-wrap items-center gap-3">
                      {whatsappHref ? (
                        <a
                          href={whatsappHref}
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs font-semibold text-success-deep hover:underline"
                        >
                          WhatsApp
                        </a>
                      ) : null}
                      <Link href={`/customers/${customer.id}`} className="text-xs font-semibold text-primary hover:underline">
                        View profile →
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>

            <div className="hidden overflow-hidden rounded-xl border border-hairline bg-canvas sm:block">
              <div className="overflow-x-auto">
                <table className="min-w-full text-left text-sm">
                  <thead className="bg-surface-soft text-xs font-medium text-mute">
                    <tr>
                      <th className="px-4 py-3">Customer</th>
                      <th className="px-4 py-3">Phone</th>
                      <th className="px-4 py-3">WhatsApp</th>
                      <th className="px-4 py-3">Address</th>
                      <th className="px-4 py-3">Profile</th>
                    </tr>
                  </thead>
                  <tbody>
                    {customers.map((customer) => {
                      const whatsappHref = toWhatsAppHref(customer.whatsapp_number ?? customer.phone ?? "");
                      return (
                        <tr key={customer.id} className="border-t border-hairline-soft hover:bg-surface-soft">
                          <td className="px-4 py-3 font-medium text-ink">
                            <Link href={`/customers/${customer.id}`} className="hover:text-primary">{customer.full_name}</Link>
                          </td>
                          <td className="px-4 py-3 text-body">{customer.phone ?? "—"}</td>
                          <td className="px-4 py-3">
                            {whatsappHref ? (
                              <a
                                href={whatsappHref}
                                target="_blank"
                                rel="noreferrer"
                                className="font-medium text-success-deep hover:underline"
                              >
                                {customer.whatsapp_number}
                              </a>
                            ) : <span className="text-mute">—</span>}
                          </td>
                          <td className="max-w-64 truncate px-4 py-3 text-body">{customer.address ?? "—"}</td>
                          <td className="px-4 py-3">
                            <Link href={`/customers/${customer.id}`} className="font-medium text-primary hover:underline">View</Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        ) : (
          <div className="rounded-xl border border-dashed border-hairline bg-canvas px-5 py-10 text-center">
            <h3 className="font-semibold text-ink">{hasFilters ? "No customers found" : "No customers yet"}</h3>
            <p className="mt-1 text-sm text-mute">
              {hasFilters ? "Try a different name or phone number." : "Add a customer above to get started."}
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
